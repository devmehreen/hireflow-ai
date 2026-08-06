import { useCallback, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseFormReset } from "react-hook-form";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import { invalidateNotifications } from "@/lib/notifications/query-keys";
import { invalidateInterviewQueries } from "@/lib/interviews/query-keys";
import { datetimeLocalToUtcIso } from "@/features/interviews/interview-display";
import { shouldIgnoreScheduleSubmit } from "@/features/interviews/schedule-interview-submission";
import {
  INTERVIEW_CREATE_CALL_SITES,
  captureSubmitStack,
  logInterviewCreate,
} from "@/lib/interviews/interview-create-log";
import { buildInterviewCreateIdempotencyKey } from "@/lib/interviews/idempotency-keys";

import type { InterviewInput } from "@/lib/validations";

export type ScheduleInterviewFormValues = {
  applicationId: string;
  title: string;
  type: InterviewInput["type"];
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  notes?: string;
  assigneeId?: string;
};

type UseScheduleInterviewOptions = {
  timezone: string;
  userId?: string | null;
  organisationId?: string | null;
  onScheduled?: () => void;
};

function createCorrelationId(): string {
  return crypto.randomUUID();
}

export function useScheduleInterview(
  reset: UseFormReset<ScheduleInterviewFormValues>,
  options: UseScheduleInterviewOptions
) {
  const queryClient = useQueryClient();
  const submissionRequestIdRef = useRef<string | null>(null);
  const correlationIdRef = useRef<string | null>(null);
  const mutateCalledForActionRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const beginFormSession = useCallback(() => {
    submissionRequestIdRef.current = crypto.randomUUID();
    correlationIdRef.current = createCorrelationId();
    mutateCalledForActionRef.current = false;
    isSubmittingRef.current = false;
    setIsSubmitting(false);

    logInterviewCreate({
      phase: "client-submit",
      callSite: INTERVIEW_CREATE_CALL_SITES.CALENDAR_FORM,
      correlationId: correlationIdRef.current,
      requestId: submissionRequestIdRef.current,
      idempotencyKey: options.organisationId
        ? buildInterviewCreateIdempotencyKey(
            options.organisationId,
            submissionRequestIdRef.current
          )
        : undefined,
      reason: "form session opened; requestId assigned for this schedule action",
      organisationId: options.organisationId ?? undefined,
      userId: options.userId ?? undefined,
    });
  }, [options.organisationId, options.userId]);

  const resetSubmission = useCallback(() => {
    submissionRequestIdRef.current = null;
    correlationIdRef.current = null;
    mutateCalledForActionRef.current = false;
    isSubmittingRef.current = false;
    setIsSubmitting(false);
  }, []);

  const openScheduleForm = useCallback(() => {
    beginFormSession();
  }, [beginFormSession]);

  const closeScheduleForm = useCallback(() => {
    resetSubmission();
  }, [resetSubmission]);

  const scheduleMutation = useMutation({
    mutationFn: (input: {
      data: ScheduleInterviewFormValues;
      requestId: string;
      correlationId: string;
    }) => {
      if (!options.organisationId) {
        throw new Error("Organisation is required to schedule an interview");
      }

      const payload = {
        ...input.data,
        scheduledAt: datetimeLocalToUtcIso(input.data.scheduledAt, options.timezone),
        assigneeId: input.data.assigneeId || undefined,
        requestId: input.requestId,
      };

      const idempotencyKey = buildInterviewCreateIdempotencyKey(
        options.organisationId,
        input.requestId
      );

      logInterviewCreate({
        phase: "client-request-start",
        callSite: INTERVIEW_CREATE_CALL_SITES.CALENDAR_MUTATION,
        correlationId: input.correlationId,
        requestId: input.requestId,
        idempotencyKey,
        applicationId: payload.applicationId,
        scheduledAt: payload.scheduledAt,
        organisationId: options.organisationId,
        userId: options.userId ?? undefined,
      });

      return apiFetch<{ interview: { id: string; idempotencyKey?: string | null } }>(
        "/api/interviews",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    onSuccess: () => {
      toast({ title: "Interview scheduled", variant: "success" });
      reset();
      options.onScheduled?.();
      resetSubmission();
      invalidateInterviewQueries(
        queryClient,
        options.userId,
        options.organisationId
      );
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      invalidateNotifications(
        queryClient,
        options.userId,
        options.organisationId
      );
    },
    onError: (error: Error) => {
      mutateCalledForActionRef.current = false;
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      toast({
        title: "Failed to schedule",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const submitSchedule = useCallback(
    (data: ScheduleInterviewFormValues) => {
      if (!submissionRequestIdRef.current || !correlationIdRef.current) {
        beginFormSession();
      }

      const requestId = submissionRequestIdRef.current;
      const correlationId = correlationIdRef.current;

      if (!requestId || !correlationId) {
        throw new Error("Schedule session is missing a request id");
      }

      if (
        shouldIgnoreScheduleSubmit(
          isSubmittingRef.current || isSubmitting,
          scheduleMutation.isPending,
          mutateCalledForActionRef.current
        )
      ) {
        logInterviewCreate({
          phase: "client-blocked",
          callSite: INTERVIEW_CREATE_CALL_SITES.CALENDAR_FORM,
          correlationId,
          requestId,
          idempotencyKey: options.organisationId
            ? buildInterviewCreateIdempotencyKey(options.organisationId, requestId)
            : undefined,
          reason: "duplicate schedule action blocked",
          sourceStack: captureSubmitStack(),
        });
        return;
      }

      logInterviewCreate({
        phase: "client-submit",
        callSite: INTERVIEW_CREATE_CALL_SITES.CALENDAR_FORM,
        correlationId,
        requestId,
        idempotencyKey: options.organisationId
          ? buildInterviewCreateIdempotencyKey(options.organisationId, requestId)
          : undefined,
        applicationId: data.applicationId,
        scheduledAt: data.scheduledAt,
        organisationId: options.organisationId ?? undefined,
        userId: options.userId ?? undefined,
        sourceStack: captureSubmitStack(),
      });

      mutateCalledForActionRef.current = true;
      isSubmittingRef.current = true;
      setIsSubmitting(true);

      scheduleMutation.mutate({ data, requestId, correlationId });
    },
    [
      beginFormSession,
      isSubmitting,
      options.organisationId,
      options.userId,
      scheduleMutation,
    ]
  );

  return {
    submitSchedule,
    openScheduleForm,
    closeScheduleForm,
    resetSubmission,
    isSubmitting: isSubmitting || scheduleMutation.isPending,
    submissionRequestIdRef,
    correlationIdRef,
  };
}

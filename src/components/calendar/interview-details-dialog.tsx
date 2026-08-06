"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  User,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  canCancelInterview,
  canEditInterview,
  canReassignInterview,
  isActiveInterviewStatus,
} from "@/features/interviews/interview-access";
import {
  formatInterviewDateTime,
  formatInterviewDuration,
  INTERVIEW_TYPE_LABELS,
  datetimeLocalToUtcIso,
  toDatetimeLocalValue,
} from "@/features/interviews/interview-display";
import type {
  InterviewAssignee,
  InterviewDetail,
  InterviewDialogMode,
} from "@/features/interviews/types";
import { invalidateNotifications } from "@/lib/notifications/query-keys";
import { invalidateInterviewQueries } from "@/lib/interviews/query-keys";

interface InterviewDetailsDialogProps {
  interviewId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timezone: string;
  initialMode?: InterviewDialogMode;
  onInterviewChanged?: () => void;
}

type EditFormState = {
  title: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location: string;
  meetingUrl: string;
  notes: string;
  assigneeId: string;
};

function buildEditForm(interview: InterviewDetail, timezone: string): EditFormState {
  return {
    title: interview.title,
    type: interview.type,
    scheduledAt: toDatetimeLocalValue(interview.scheduledAt, timezone),
    duration: interview.duration,
    location: interview.location ?? "",
    meetingUrl: interview.meetingUrl ?? "",
    notes: interview.notes ?? "",
    assigneeId: interview.assigneeId ?? "",
  };
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  );
}

export function InterviewDetailsDialog({
  interviewId,
  open,
  onOpenChange,
  timezone,
  initialMode = "view",
  onInterviewChanged,
}: InterviewDetailsDialogProps) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [mode, setMode] = useState<InterviewDialogMode>("view");
  const [form, setForm] = useState<EditFormState | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const userId = session?.user?.id ?? "";
  const organisationId = session?.user?.organisationId;
  const userRole = session?.user?.role;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["interview-detail", interviewId],
    queryFn: () =>
      apiFetch<{ interview: InterviewDetail }>(`/api/interviews/${interviewId}`),
    enabled: open && Boolean(interviewId),
  });

  const { data: assigneesData } = useQuery({
    queryKey: ["member-assignees"],
    queryFn: () =>
      apiFetch<{ members: InterviewAssignee[] }>("/api/members/assignees"),
    enabled: open && mode !== "view",
  });

  const interview = data?.interview;

  useEffect(() => {
    if (!open) {
      setMode("view");
      setForm(null);
      setCancelReason("");
      setShowCancelConfirm(false);
      return;
    }

    setMode(initialMode);
  }, [open, interviewId, initialMode]);

  useEffect(() => {
    if (interview && mode !== "view" && mode !== "cancel") {
      setForm(buildEditForm(interview, timezone));
    }
  }, [interview, mode, timezone]);

  const permissions = useMemo(() => {
    if (!interview || !userRole) {
      return {
        canEdit: false,
        canCancel: false,
        canReassign: false,
      };
    }

    const accessRecord = {
      status: interview.status,
      assigneeId: interview.assigneeId,
      createdById: interview.createdById,
    };

    return {
      canEdit: canEditInterview(userRole, userId, accessRecord),
      canCancel: canCancelInterview(userRole, userId, accessRecord),
      canReassign: canReassignInterview(userRole, userId, accessRecord),
    };
  }, [interview, userId, userRole]);

  function invalidateCalendarQueries() {
    invalidateInterviewQueries(queryClient, userId, organisationId);
    queryClient.invalidateQueries({ queryKey: ["interview-detail", interviewId] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    invalidateNotifications(queryClient, userId, organisationId);
    onInterviewChanged?.();
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ interview: InterviewDetail }>(`/api/interviews/${interviewId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["interviews"] });
      await queryClient.cancelQueries({ queryKey: ["interview-schedule-summary"] });

      const previousInterviews = queryClient.getQueriesData({ queryKey: ["interviews"] });
      const previousSummary = queryClient.getQueriesData({
        queryKey: ["interview-schedule-summary"],
      });

      if (payload.status === "CANCELLED") {
        queryClient.setQueriesData<{ interviews: InterviewDetail[] }>(
          { queryKey: ["interviews"] },
          (current) =>
            current
              ? {
                  ...current,
                  interviews: current.interviews.filter(
                    (entry) => entry.id !== interviewId
                  ),
                }
              : current
        );
        queryClient.setQueriesData<{ upcomingInterviews: InterviewDetail[] }>(
          { queryKey: ["interview-schedule-summary"] },
          (current) =>
            current
              ? {
                  ...current,
                  upcomingInterviews: current.upcomingInterviews.filter(
                    (entry) => entry.id !== interviewId
                  ),
                }
              : current
        );
      }

      return { previousInterviews, previousSummary };
    },
    onError: (error: Error, _payload, context) => {
      context?.previousInterviews.forEach(([key, value]) => {
        queryClient.setQueryData(key, value);
      });
      context?.previousSummary.forEach(([key, value]) => {
        queryClient.setQueryData(key, value);
      });
      toast({
        title: "Unable to update interview",
        description: error.message,
        variant: "destructive",
      });
    },
    onSuccess: (_response, payload) => {
      toast({
        title:
          payload.status === "CANCELLED"
            ? "Interview cancelled"
            : mode === "reassign"
              ? "Interviewer reassigned"
              : mode === "reschedule"
                ? "Interview rescheduled"
                : "Interview updated",
        variant: "success",
      });
      setMode("view");
      setShowCancelConfirm(false);
      invalidateCalendarQueries();
      void refetch();
    },
  });

  function handleSaveEdit() {
    if (!form || !interviewId) return;

    updateMutation.mutate({
      title: form.title,
      type: form.type,
      scheduledAt: datetimeLocalToUtcIso(form.scheduledAt, timezone),
      duration: form.duration,
      location: form.location || undefined,
      meetingUrl: form.meetingUrl || "",
      notes: form.notes || undefined,
      ...(mode !== "reassign" || permissions.canReassign
        ? { assigneeId: form.assigneeId || undefined }
        : {}),
    });
  }

  function handleReassign() {
    if (!form || !interviewId) return;

    updateMutation.mutate({
      assigneeId: form.assigneeId || undefined,
    });
  }

  function handleCancelInterview() {
    if (!interviewId) return;

    updateMutation.mutate({
      status: "CANCELLED",
      cancellationReason: cancelReason.trim() || undefined,
    });
  }

  const dialogTitle =
    mode === "edit"
      ? "Edit interview"
      : mode === "reschedule"
        ? "Reschedule interview"
        : mode === "reassign"
          ? "Reassign interviewer"
          : mode === "cancel"
            ? "Cancel interview"
            : "Interview details";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>
              {interview
                ? `${interview.application.candidate.firstName} ${interview.application.candidate.lastName} · ${interview.application.job.title}`
                : "Loading interview details"}
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : isError || !interview ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Unable to load this interview.
            </div>
          ) : mode === "view" ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{INTERVIEW_TYPE_LABELS[interview.type] ?? interview.type}</Badge>
                <Badge
                  variant={isActiveInterviewStatus(interview.status) ? "secondary" : "outline"}
                >
                  {interview.status.replace(/_/g, " ")}
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailRow label="Candidate">
                  <Link
                    href={`/candidates/${interview.application.candidate.id}`}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    {interview.application.candidate.firstName}{" "}
                    {interview.application.candidate.lastName}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </DetailRow>
                <DetailRow label="Job">{interview.application.job.title}</DetailRow>
                <DetailRow label="Date">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {formatInterviewDateTime(interview.scheduledAt, timezone, {
                      weekday: "short",
                    })}
                  </span>
                </DetailRow>
                <DetailRow label="Duration">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {formatInterviewDuration(interview.duration)}
                  </span>
                </DetailRow>
                <DetailRow label="Interviewer">
                  {interview.assignee ? (
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-4 w-4 text-muted-foreground" aria-hidden />
                      {interview.assignee.firstName} {interview.assignee.lastName}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Unassigned</span>
                  )}
                </DetailRow>
                <DetailRow label="Meeting link">
                  {interview.meetingUrl ? (
                    <a
                      href={interview.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 break-all text-primary hover:underline"
                    >
                      <Video className="h-4 w-4 shrink-0" aria-hidden />
                      {interview.meetingUrl}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">Not provided</span>
                  )}
                </DetailRow>
                <DetailRow label="Location">
                  {interview.location ? (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden />
                      {interview.location}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not provided</span>
                  )}
                </DetailRow>
              </div>

              {interview.notes ? (
                <DetailRow label="Notes">
                  <p className="whitespace-pre-wrap rounded-lg border border-border/60 bg-muted/20 p-3">
                    {interview.notes}
                  </p>
                </DetailRow>
              ) : null}

              {isActiveInterviewStatus(interview.status) && (
                <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
                  {permissions.canEdit && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setMode("edit")}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setMode("reschedule")}>
                        Reschedule
                      </Button>
                    </>
                  )}
                  {permissions.canReassign && (
                    <Button size="sm" variant="outline" onClick={() => setMode("reassign")}>
                      Reassign interviewer
                    </Button>
                  )}
                  {permissions.canCancel && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setShowCancelConfirm(true)}
                    >
                      Cancel interview
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : mode === "reassign" && form ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Assign to team member</Label>
                <Select
                  value={form.assigneeId || "none"}
                  onValueChange={(value) =>
                    setForm((current) =>
                      current
                        ? { ...current, assigneeId: value === "none" ? "" : value }
                        : current
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select interviewer or recruiter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No assignee</SelectItem>
                    {(assigneesData?.members ?? []).map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.firstName} {member.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setMode("view")}>
                  Back
                </Button>
                <Button
                  onClick={handleReassign}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  Save assignment
                </Button>
              </DialogFooter>
            </div>
          ) : form ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {mode === "edit" && (
                <>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="edit-title">Title</Label>
                    <Input
                      id="edit-title"
                      value={form.title}
                      onChange={(event) =>
                        setForm((current) =>
                          current ? { ...current, title: event.target.value } : current
                        )
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={form.type}
                      onValueChange={(value) =>
                        setForm((current) =>
                          current ? { ...current, type: value } : current
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(INTERVIEW_TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="edit-scheduledAt">Date & time</Label>
                <Input
                  id="edit-scheduledAt"
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(event) =>
                    setForm((current) =>
                      current ? { ...current, scheduledAt: event.target.value } : current
                    )
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-duration">Duration (minutes)</Label>
                <Input
                  id="edit-duration"
                  type="number"
                  min={15}
                  max={480}
                  value={form.duration}
                  onChange={(event) =>
                    setForm((current) =>
                      current
                        ? { ...current, duration: Number(event.target.value) }
                        : current
                    )
                  }
                />
              </div>

              {(mode === "edit" || mode === "reschedule") && permissions.canReassign && (
                <div className="space-y-2 sm:col-span-2">
                  <Label>Interviewer</Label>
                  <Select
                    value={form.assigneeId || "none"}
                    onValueChange={(value) =>
                      setForm((current) =>
                        current
                          ? { ...current, assigneeId: value === "none" ? "" : value }
                          : current
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select interviewer or recruiter" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No assignee</SelectItem>
                      {(assigneesData?.members ?? []).map((member) => (
                        <SelectItem key={member.id} value={member.id}>
                          {member.firstName} {member.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="edit-location">Location</Label>
                <Input
                  id="edit-location"
                  value={form.location}
                  onChange={(event) =>
                    setForm((current) =>
                      current ? { ...current, location: event.target.value } : current
                    )
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-meetingUrl">Meeting URL</Label>
                <Input
                  id="edit-meetingUrl"
                  value={form.meetingUrl}
                  onChange={(event) =>
                    setForm((current) =>
                      current ? { ...current, meetingUrl: event.target.value } : current
                    )
                  }
                />
              </div>

              {mode === "edit" && (
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="edit-notes">Notes</Label>
                  <Textarea
                    id="edit-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(event) =>
                      setForm((current) =>
                        current ? { ...current, notes: event.target.value } : current
                      )
                    }
                  />
                </div>
              )}

              <DialogFooter className="sm:col-span-2">
                <Button variant="outline" onClick={() => setMode("view")}>
                  Back
                </Button>
                <Button onClick={handleSaveEdit} disabled={updateMutation.isPending}>
                  {updateMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  Save changes
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this interview?</AlertDialogTitle>
            <AlertDialogDescription>
              The interview will be marked as cancelled and removed from the calendar.
              Assigned team members will be notified.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Cancellation reason (optional)</Label>
            <Textarea
              id="cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Share a brief reason for the team..."
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateMutation.isPending}>
              Keep interview
            </AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={handleCancelInterview}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              )}
              Cancel interview
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function InterviewEventButton({
  label,
  className,
  onClick,
}: {
  label: string;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "mt-0.5 w-full truncate rounded bg-primary/10 px-1 py-0.5 text-left text-[10px] text-primary transition hover:bg-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {label}
    </button>
  );
}

export { InterviewEventButton };

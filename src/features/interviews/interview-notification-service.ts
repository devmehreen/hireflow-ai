import type { InterviewStatus } from "@prisma/client";
import {
  notifyInterviewCancelled,
  notifyInterviewRescheduled,
  notifyInterviewScheduled,
} from "@/lib/notifications/targeted-notifications";
import { candidateNotificationName } from "@/lib/notifications/activity-notifications";

export type InterviewNotificationRecord = {
  id: string;
  applicationId: string;
  title: string;
  scheduledAt: Date;
  status: InterviewStatus;
  assigneeId: string | null;
  duration: number;
  location?: string | null;
  meetingUrl?: string | null;
  application: {
    candidate: { id: string; firstName: string; lastName: string };
    job: { createdById: string };
  };
};

export type InterviewUpdatePayload = {
  status?: InterviewStatus;
  scheduledAt?: string;
  duration?: number;
  assigneeId?: string;
  location?: string;
  meetingUrl?: string;
};

function buildContext(
  interview: InterviewNotificationRecord,
  organisationId: string,
  actorUserId: string,
  timezone: string
) {
  const candidate = interview.application.candidate;
  const job = interview.application.job;

  return {
    organisationId,
    actorUserId,
    interviewId: interview.id,
    applicationId: interview.applicationId,
    candidateId: candidate.id,
    candidateName: candidateNotificationName(candidate),
    title: interview.title,
    scheduledAt: interview.scheduledAt,
    assigneeId: interview.assigneeId,
    jobCreatedById: job.createdById,
    timezone,
  };
}

export function hasInterviewRescheduleChanges(
  existing: InterviewNotificationRecord,
  updates: InterviewUpdatePayload
): boolean {
  if (
    updates.scheduledAt !== undefined &&
    new Date(updates.scheduledAt).getTime() !== existing.scheduledAt.getTime()
  ) {
    return true;
  }

  if (
    updates.duration !== undefined &&
    updates.duration !== existing.duration
  ) {
    return true;
  }

  if (
    updates.assigneeId !== undefined &&
    (updates.assigneeId || null) !== existing.assigneeId
  ) {
    return true;
  }

  if (
    updates.location !== undefined &&
    (updates.location || null) !== (existing.location ?? null)
  ) {
    return true;
  }

  if (
    updates.meetingUrl !== undefined &&
    (updates.meetingUrl || null) !== (existing.meetingUrl ?? null)
  ) {
    return true;
  }

  return false;
}

/** Single entry point after interview creation. */
export async function notifyAfterInterviewCreated(input: {
  interview: InterviewNotificationRecord;
  organisationId: string;
  actorUserId: string;
  timezone: string;
}): Promise<void> {
  await notifyInterviewScheduled(
    buildContext(
      input.interview,
      input.organisationId,
      input.actorUserId,
      input.timezone
    )
  );
}

/** Single entry point after interview update; decides cancel vs reschedule notifications. */
export async function notifyAfterInterviewUpdated(input: {
  existing: InterviewNotificationRecord;
  updated: InterviewNotificationRecord;
  updates: InterviewUpdatePayload;
  organisationId: string;
  actorUserId: string;
  timezone: string;
}): Promise<void> {
  const context = buildContext(
    input.updated,
    input.organisationId,
    input.actorUserId,
    input.timezone
  );

  const isCancellation = input.updates.status === "CANCELLED";

  if (isCancellation) {
    if (input.existing.status === "CANCELLED") {
      return;
    }
    await notifyInterviewCancelled(context);
    return;
  }

  if (
    input.existing.status !== "CANCELLED" &&
    hasInterviewRescheduleChanges(input.existing, input.updates)
  ) {
    await notifyInterviewRescheduled(context);
  }
}

/** Single entry point for soft-cancel via DELETE. */
export async function notifyAfterInterviewCancelled(input: {
  existing: InterviewNotificationRecord;
  updated: InterviewNotificationRecord;
  organisationId: string;
  actorUserId: string;
  timezone: string;
}): Promise<void> {
  if (input.existing.status === "CANCELLED") {
    return;
  }

  await notifyInterviewCancelled(
    buildContext(
      input.updated,
      input.organisationId,
      input.actorUserId,
      input.timezone
    )
  );
}

export type InterviewNotificationEvent =
  | "INTERVIEW_ASSIGNED"
  | "INTERVIEW_RESCHEDULED"
  | "INTERVIEW_CANCELLED"
  | "INTERVIEW_UPDATED";

export function buildInterviewNotificationIdempotencyKey(input: {
  organisationId: string;
  recipientUserId: string;
  interviewId: string;
  event: InterviewNotificationEvent;
  /** Required for reschedule/update events to distinguish separate actions. */
  eventVersion?: string | number;
}): string {
  const base = [
    input.organisationId,
    input.recipientUserId,
    input.interviewId,
    input.event,
  ].join(":");

  if (
    input.event === "INTERVIEW_RESCHEDULED" ||
    input.event === "INTERVIEW_UPDATED"
  ) {
    if (input.eventVersion === undefined) {
      throw new Error(
        `eventVersion is required for ${input.event} idempotency keys`
      );
    }
    return `${base}:${input.eventVersion}`;
  }

  return base;
}

export function interviewRescheduleEventVersion(scheduledAt: Date): string {
  return String(scheduledAt.getTime());
}

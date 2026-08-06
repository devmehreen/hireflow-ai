export const INTERVIEW_CREATE_CALL_SITES = {
  CALENDAR_FORM:
    "src/app/calendar/page.tsx → useScheduleInterview → submitSchedule",
  CALENDAR_MUTATION:
    "src/features/interviews/use-schedule-interview.ts → mutationFn → apiFetch",
  API_POST: "src/app/api/interviews/route.ts → POST",
  REPOSITORY_CREATE:
    "src/features/interviews/repositories/interview-repository.ts → create",
} as const;

export type InterviewCreatePhase =
  | "client-submit"
  | "client-request-start"
  | "client-blocked"
  | "server-received"
  | "server-create-attempt"
  | "server-result";

export type InterviewCreateLogEvent = {
  phase: InterviewCreatePhase;
  callSite: string;
  correlationId?: string;
  timestamp?: string;
  requestId?: string;
  idempotencyKey?: string | null;
  interviewId?: string;
  created?: boolean;
  applicationId?: string;
  scheduledAt?: string;
  organisationId?: string;
  userId?: string;
  reason?: string;
  sourceStack?: string;
};

function withTimestamp(event: InterviewCreateLogEvent): InterviewCreateLogEvent {
  return {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  };
}

export function logInterviewCreate(event: InterviewCreateLogEvent): void {
  console.info("[interview-create]", withTimestamp(event));
}

export function captureSubmitStack(): string | undefined {
  if (process.env.NODE_ENV === "production") {
    return undefined;
  }

  const stack = new Error("schedule submit trace").stack;
  if (!stack) {
    return undefined;
  }

  return stack
    .split("\n")
    .slice(2, 8)
    .map((line) => line.trim())
    .join(" | ");
}

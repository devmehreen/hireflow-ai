import type { UserRole } from "@prisma/client";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { ACTIVE_INTERVIEW_STATUSES } from "@/features/interviews/interview-scheduling";

export type InterviewAccessRecord = {
  status: string;
  assigneeId: string | null;
  createdById: string;
};

export function isActiveInterviewStatus(status: string): boolean {
  return ACTIVE_INTERVIEW_STATUSES.includes(
    status as (typeof ACTIVE_INTERVIEW_STATUSES)[number]
  );
}

export function canScheduleInterviews(role: UserRole): boolean {
  return hasPermission(role, "SCHEDULE_INTERVIEWS");
}

export function canManageAnyInterview(role: UserRole): boolean {
  return hasPermission(role, "SCHEDULE_INTERVIEWS");
}

export function canEditInterview(
  role: UserRole,
  userId: string,
  interview: InterviewAccessRecord
): boolean {
  if (!isActiveInterviewStatus(interview.status)) {
    return false;
  }

  if (!hasPermission(role, "EDIT_INTERVIEWS")) {
    return false;
  }

  if (hasPermission(role, "SCHEDULE_INTERVIEWS")) {
    return true;
  }

  if (role === "INTERVIEWER") {
    return interview.assigneeId === userId;
  }

  return false;
}

export function canCancelInterview(
  role: UserRole,
  userId: string,
  interview: InterviewAccessRecord
): boolean {
  if (!isActiveInterviewStatus(interview.status)) {
    return false;
  }

  if (!hasPermission(role, "CANCEL_INTERVIEWS")) {
    return false;
  }

  return canManageAnyInterview(role);
}

export function canReassignInterview(
  role: UserRole,
  userId: string,
  interview: InterviewAccessRecord
): boolean {
  if (!isActiveInterviewStatus(interview.status)) {
    return false;
  }

  if (!hasPermission(role, "REASSIGN_INTERVIEWERS")) {
    return false;
  }

  return canManageAnyInterview(role);
}

export function canViewInterviewDetails(role: UserRole): boolean {
  return hasPermission(role, "VIEW_INTERVIEWS" as Permission);
}

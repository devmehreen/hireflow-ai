import { UserRole } from "@prisma/client";
import { hasPermission } from "@/lib/auth/permissions";
import {
  canCancelInterview,
  canEditInterview,
  canReassignInterview,
  canScheduleInterviews,
  canViewInterviewDetails,
} from "@/features/interviews/interview-access";
import {
  interviewScheduleSummaryQueryKey,
  interviewsListQueryKey,
} from "@/lib/interviews/query-keys";

const activeInterview = {
  status: "SCHEDULED",
  assigneeId: "interviewer-1",
  createdById: "owner-1",
};

describe("viewer interview permissions", () => {
  it("denies all interview mutation capabilities centrally", () => {
    expect(hasPermission(UserRole.VIEWER, "SCHEDULE_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "EDIT_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "CANCEL_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "REASSIGN_INTERVIEWERS")).toBe(false);
  });

  it("allows read-only calendar access", () => {
    expect(hasPermission(UserRole.VIEWER, "VIEW_INTERVIEWS")).toBe(true);
    expect(canViewInterviewDetails(UserRole.VIEWER)).toBe(true);
    expect(canScheduleInterviews(UserRole.VIEWER)).toBe(false);
  });

  it("blocks viewer interview detail actions", () => {
    expect(canEditInterview(UserRole.VIEWER, "viewer-1", activeInterview)).toBe(
      false
    );
    expect(
      canCancelInterview(UserRole.VIEWER, "viewer-1", activeInterview)
    ).toBe(false);
    expect(
      canReassignInterview(UserRole.VIEWER, "viewer-1", activeInterview)
    ).toBe(false);
  });
});

describe("recruiter and owner interview permissions", () => {
  it("allows recruiters to schedule and manage interviews", () => {
    expect(canScheduleInterviews(UserRole.RECRUITER)).toBe(true);
    expect(canEditInterview(UserRole.RECRUITER, "recruiter-1", activeInterview)).toBe(
      true
    );
    expect(
      canCancelInterview(UserRole.RECRUITER, "recruiter-1", activeInterview)
    ).toBe(true);
    expect(
      canReassignInterview(UserRole.RECRUITER, "recruiter-1", activeInterview)
    ).toBe(true);
  });

  it("allows owners to schedule and manage interviews", () => {
    expect(canScheduleInterviews(UserRole.OWNER)).toBe(true);
    expect(canEditInterview(UserRole.OWNER, "owner-1", activeInterview)).toBe(true);
  });
});

describe("interviewer interview permissions", () => {
  it("allows assigned interviewers to edit but not cancel or reassign", () => {
    expect(
      canEditInterview(UserRole.INTERVIEWER, "interviewer-1", activeInterview)
    ).toBe(true);
    expect(
      canCancelInterview(UserRole.INTERVIEWER, "interviewer-1", activeInterview)
    ).toBe(false);
    expect(
      canReassignInterview(UserRole.INTERVIEWER, "interviewer-1", activeInterview)
    ).toBe(false);
    expect(canScheduleInterviews(UserRole.INTERVIEWER)).toBe(false);
  });
});

describe("workspace-scoped permission cache keys", () => {
  it("scopes interview queries by user and organisation", () => {
    expect(interviewScheduleSummaryQueryKey("user-a", "org-1")).toEqual([
      "interview-schedule-summary",
      "user-a",
      "org-1",
    ]);
    expect(interviewsListQueryKey("2026-01-01", "2026-02-01", "user-a", "org-1")).toEqual([
      "interviews",
      "2026-01-01",
      "2026-02-01",
      "user-a",
      "org-1",
    ]);
    expect(interviewScheduleSummaryQueryKey("user-a", "org-2")).not.toEqual(
      interviewScheduleSummaryQueryKey("user-a", "org-1")
    );
  });

  it("models different roles in different workspaces via session role", () => {
    const ownerWorkspaceRole = UserRole.OWNER;
    const viewerWorkspaceRole = UserRole.VIEWER;

    expect(canScheduleInterviews(ownerWorkspaceRole)).toBe(true);
    expect(canScheduleInterviews(viewerWorkspaceRole)).toBe(false);
  });
});

describe("interview API permission gates", () => {
  it("maps mutation routes to central permissions", () => {
    expect(hasPermission(UserRole.VIEWER, "SCHEDULE_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "EDIT_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "CANCEL_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.RECRUITER, "SCHEDULE_INTERVIEWS")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "EDIT_INTERVIEWS")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "CANCEL_INTERVIEWS")).toBe(true);
  });
});

import { UserRole } from "@prisma/client";
import {
  canCancelInterview,
  canEditInterview,
  canManageAnyInterview,
  canReassignInterview,
  canScheduleInterviews,
  isActiveInterviewStatus,
} from "@/features/interviews/interview-access";
import {
  appendCancellationNote,
  formatInterviewDuration,
} from "@/features/interviews/interview-display";

const assignedInterview = {
  status: "SCHEDULED",
  assigneeId: "interviewer-1",
  createdById: "owner-1",
};

describe("interview access", () => {
  it("allows recruiters and admins to manage any active interview", () => {
    expect(canManageAnyInterview(UserRole.RECRUITER)).toBe(true);
    expect(canEditInterview(UserRole.RECRUITER, "recruiter-1", assignedInterview)).toBe(
      true
    );
    expect(canCancelInterview(UserRole.RECRUITER, "recruiter-1", assignedInterview)).toBe(
      true
    );
    expect(canReassignInterview(UserRole.RECRUITER, "recruiter-1", assignedInterview)).toBe(
      true
    );
  });

  it("allows assigned interviewers to edit but not cancel or reassign", () => {
    expect(
      canEditInterview(UserRole.INTERVIEWER, "interviewer-1", assignedInterview)
    ).toBe(true);
    expect(
      canCancelInterview(UserRole.INTERVIEWER, "interviewer-1", assignedInterview)
    ).toBe(false);
    expect(
      canReassignInterview(UserRole.INTERVIEWER, "interviewer-1", assignedInterview)
    ).toBe(false);
  });

  it("blocks viewers from editing interviews", () => {
    expect(canScheduleInterviews(UserRole.VIEWER)).toBe(false);
    expect(canEditInterview(UserRole.VIEWER, "viewer-1", assignedInterview)).toBe(false);
    expect(canCancelInterview(UserRole.VIEWER, "viewer-1", assignedInterview)).toBe(false);
    expect(canReassignInterview(UserRole.VIEWER, "viewer-1", assignedInterview)).toBe(false);
  });

  it("blocks edits on cancelled interviews", () => {
    expect(
      canEditInterview(UserRole.RECRUITER, "recruiter-1", {
        ...assignedInterview,
        status: "CANCELLED",
      })
    ).toBe(false);
  });
});

describe("interview display helpers", () => {
  it("formats duration labels", () => {
    expect(formatInterviewDuration(45)).toBe("45 minutes");
    expect(formatInterviewDuration(60)).toBe("1 hour");
    expect(formatInterviewDuration(90)).toBe("1h 30m");
  });

  it("appends cancellation notes without overwriting existing notes", () => {
    expect(appendCancellationNote("Existing note", "Candidate unavailable")).toBe(
      "Existing note\n\nCancellation reason: Candidate unavailable"
    );
    expect(appendCancellationNote(null, "")).toBeNull();
  });

  it("recognises active interview statuses", () => {
    expect(isActiveInterviewStatus("SCHEDULED")).toBe(true);
    expect(isActiveInterviewStatus("CANCELLED")).toBe(false);
  });
});

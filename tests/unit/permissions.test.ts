import { hasPermission, hasMinimumRole } from "@/lib/auth/permissions";
import { UserRole } from "@prisma/client";

describe("hasPermission", () => {
  it("allows OWNER to manage billing", () => {
    expect(hasPermission(UserRole.OWNER, "MANAGE_BILLING")).toBe(true);
  });

  it("denies RECRUITER from managing billing", () => {
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_BILLING")).toBe(false);
  });

  it("allows RECRUITER to manage jobs", () => {
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_JOBS")).toBe(true);
  });

  it("allows HIRING_MANAGER to view candidates", () => {
    expect(hasPermission(UserRole.HIRING_MANAGER, "VIEW_CANDIDATES")).toBe(true);
  });

  it("denies INTERVIEWER from managing pipeline", () => {
    expect(hasPermission(UserRole.INTERVIEWER, "MANAGE_PIPELINE")).toBe(false);
  });

  it("allows viewers to view interviews but not schedule them", () => {
    expect(hasPermission(UserRole.VIEWER, "VIEW_INTERVIEWS")).toBe(true);
    expect(hasPermission(UserRole.VIEWER, "SCHEDULE_INTERVIEWS")).toBe(false);
    expect(hasPermission(UserRole.VIEWER, "EDIT_INTERVIEWS")).toBe(false);
  });
});

describe("hasMinimumRole", () => {
  it("OWNER meets all role requirements", () => {
    expect(hasMinimumRole(UserRole.OWNER, UserRole.INTERVIEWER)).toBe(true);
  });

  it("INTERVIEWER does not meet RECRUITER requirement", () => {
    expect(hasMinimumRole(UserRole.INTERVIEWER, UserRole.RECRUITER)).toBe(false);
  });

  it("VIEWER does not meet INTERVIEWER requirement", () => {
    expect(hasMinimumRole(UserRole.VIEWER, UserRole.INTERVIEWER)).toBe(false);
  });

  it("HR_ADMIN meets RECRUITER requirement", () => {
    expect(hasMinimumRole(UserRole.HR_ADMIN, UserRole.RECRUITER)).toBe(true);
  });
});

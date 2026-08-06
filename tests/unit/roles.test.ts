import { UserRole } from "@prisma/client";
import {
  getInvitableRoles,
  getRoleDefinition,
  getRolePermissionSummary,
  hasCapability,
  ROLE_DEFINITIONS,
} from "@/lib/auth/roles";
import { hasPermission } from "@/lib/auth/permissions";

describe("role definitions", () => {
  it("includes all six workspace roles", () => {
    expect(Object.keys(ROLE_DEFINITIONS).sort()).toEqual(
      [
        UserRole.HIRING_MANAGER,
        UserRole.HR_ADMIN,
        UserRole.INTERVIEWER,
        UserRole.OWNER,
        UserRole.RECRUITER,
        UserRole.VIEWER,
      ].sort()
    );
  });

  it("provides descriptions and invite summaries for every role", () => {
    for (const role of Object.values(UserRole)) {
      const definition = getRoleDefinition(role);
      expect(definition.description.length).toBeGreaterThan(10);
      expect(definition.inviteSummary.length).toBeGreaterThan(10);
    }
  });

  it("updates permission summary when role changes", () => {
    const recruiterSummary = getRolePermissionSummary(UserRole.RECRUITER);
    const viewerSummary = getRolePermissionSummary(UserRole.VIEWER);

    expect(
      recruiterSummary.granted.some((item) => item.label === "Create jobs")
    ).toBe(true);
    expect(
      recruiterSummary.granted.some((item) => item.label === "Archive jobs")
    ).toBe(true);
    expect(
      viewerSummary.granted.some((item) => item.label === "Create jobs")
    ).toBe(false);
    expect(
      viewerSummary.denied.some((item) => item.label === "Invite users")
    ).toBe(true);
  });
});

describe("viewer permissions", () => {
  it("is read-only across management capabilities", () => {
    expect(hasCapability(UserRole.VIEWER, "VIEW_JOBS")).toBe(true);
    expect(hasCapability(UserRole.VIEWER, "VIEW_CANDIDATES")).toBe(true);
    expect(hasCapability(UserRole.VIEWER, "VIEW_ANALYTICS")).toBe(true);
    expect(hasCapability(UserRole.VIEWER, "CREATE_JOBS")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "INVITE_USERS")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "DELETE_ORGANISATION")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "SCHEDULE_INTERVIEWS")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "EDIT_INTERVIEWS")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "CANCEL_INTERVIEWS")).toBe(false);
    expect(hasCapability(UserRole.VIEWER, "REASSIGN_INTERVIEWERS")).toBe(false);
  });

  it("can access view permissions through hasPermission", () => {
    expect(hasPermission(UserRole.VIEWER, "VIEW_PIPELINE")).toBe(true);
    expect(hasPermission(UserRole.VIEWER, "VIEW_INTERVIEWS")).toBe(true);
    expect(hasPermission(UserRole.VIEWER, "MANAGE_JOBS")).toBe(false);
  });
});

describe("recruiter permissions", () => {
  it("can manage hiring workflows but not invite users or delete organisation", () => {
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_JOBS")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "ARCHIVE_JOBS")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_CANDIDATES")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "SEND_OFFERS")).toBe(true);
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_USERS")).toBe(false);
    expect(hasPermission(UserRole.RECRUITER, "DELETE_CANDIDATES")).toBe(false);
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_SETTINGS")).toBe(false);
    expect(hasCapability(UserRole.RECRUITER, "DELETE_ORGANISATION")).toBe(false);
  });
});

describe("invitable roles", () => {
  it("allows owners to invite viewers", () => {
    expect(getInvitableRoles(UserRole.OWNER)).toContain(UserRole.VIEWER);
  });

  it("allows hr admins to invite viewers", () => {
    expect(getInvitableRoles(UserRole.HR_ADMIN)).toContain(UserRole.VIEWER);
  });
});

describe("owner access", () => {
  it("retains full access including delete organisation", () => {
    expect(hasPermission(UserRole.OWNER, "MANAGE_BILLING")).toBe(true);
    expect(hasPermission(UserRole.OWNER, "MANAGE_USERS")).toBe(true);
    expect(hasPermission(UserRole.OWNER, "DELETE_CANDIDATES")).toBe(true);
    expect(hasCapability(UserRole.OWNER, "DELETE_ORGANISATION")).toBe(true);
  });
});

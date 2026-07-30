import { UserRole } from "@prisma/client";

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  OWNER: 100,
  HR_ADMIN: 80,
  RECRUITER: 60,
  HIRING_MANAGER: 40,
  INTERVIEWER: 20,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  OWNER: "Owner",
  HR_ADMIN: "HR Admin",
  RECRUITER: "Recruiter",
  HIRING_MANAGER: "Hiring Manager",
  INTERVIEWER: "Interviewer",
};

export const PERMISSIONS = {
  MANAGE_ORGANISATION: [UserRole.OWNER, UserRole.HR_ADMIN],
  MANAGE_USERS: [UserRole.OWNER, UserRole.HR_ADMIN],
  MANAGE_BILLING: [UserRole.OWNER],
  MANAGE_JOBS: [UserRole.OWNER, UserRole.HR_ADMIN, UserRole.RECRUITER],
  VIEW_JOBS: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
    UserRole.INTERVIEWER,
  ],
  MANAGE_CANDIDATES: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
  ],
  VIEW_CANDIDATES: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
    UserRole.INTERVIEWER,
  ],
  MANAGE_PIPELINE: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
  ],
  SCHEDULE_INTERVIEWS: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
  ],
  VIEW_ANALYTICS: [
    UserRole.OWNER,
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
  ],
  MANAGE_SETTINGS: [UserRole.OWNER, UserRole.HR_ADMIN],
  VIEW_AUDIT_LOGS: [UserRole.OWNER, UserRole.HR_ADMIN],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly UserRole[]).includes(role);
}

export function hasMinimumRole(userRole: UserRole, requiredRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

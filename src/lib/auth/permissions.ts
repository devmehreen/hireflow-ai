import { UserRole } from "@prisma/client";
import {
  hasCapability,
  ROLE_HIERARCHY,
  ROLE_LABELS,
  type RoleCapability,
} from "@/lib/auth/roles";

export { ROLE_HIERARCHY, ROLE_LABELS };

export const PERMISSIONS = {
  MANAGE_ORGANISATION: "MANAGE_ORG_SETTINGS",
  MANAGE_USERS: "INVITE_USERS",
  MANAGE_BILLING: "MANAGE_BILLING",
  MANAGE_SETTINGS: "MANAGE_ORG_SETTINGS",
  VIEW_AUDIT_LOGS: "VIEW_AUDIT_LOGS",
  MANAGE_JOBS: "CREATE_JOBS",
  EDIT_JOBS: "EDIT_JOBS",
  ARCHIVE_JOBS: "ARCHIVE_JOBS",
  VIEW_JOBS: "VIEW_JOBS",
  MANAGE_CANDIDATES: "ADD_CANDIDATES",
  DELETE_CANDIDATES: "DELETE_CANDIDATES",
  VIEW_CANDIDATES: "VIEW_CANDIDATES",
  MANAGE_PIPELINE: "MOVE_PIPELINE_STAGES",
  VIEW_PIPELINE: "VIEW_PIPELINE",
  SCHEDULE_INTERVIEWS: "SCHEDULE_INTERVIEWS",
  EDIT_INTERVIEWS: "EDIT_INTERVIEWS",
  CANCEL_INTERVIEWS: "CANCEL_INTERVIEWS",
  REASSIGN_INTERVIEWERS: "REASSIGN_INTERVIEWERS",
  VIEW_INTERVIEWS: "VIEW_INTERVIEWS",
  SEND_OFFERS: "SEND_OFFERS",
  VIEW_ANALYTICS: "VIEW_ANALYTICS",
  SUBMIT_INTERVIEW_FEEDBACK: "SUBMIT_INTERVIEW_FEEDBACK",
  LEAVE_HIRING_FEEDBACK: "LEAVE_HIRING_FEEDBACK",
} as const satisfies Record<string, RoleCapability>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return hasCapability(role, PERMISSIONS[permission]);
}

export function hasMinimumRole(
  userRole: UserRole,
  requiredRole: UserRole
): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

export function canPerformAny(
  role: UserRole,
  permissions: Permission[]
): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

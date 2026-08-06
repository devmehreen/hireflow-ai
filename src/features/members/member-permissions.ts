import { UserRole } from "@prisma/client";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getInvitableRoles as getRolesInvitableRoles,
  hasCapability,
  ROLE_HIERARCHY,
} from "@/lib/auth/roles";

export { RECRUITER_ROLES } from "@/lib/auth/roles";

export function canManageMembers(actorRole: UserRole): boolean {
  return hasPermission(actorRole, "MANAGE_USERS");
}

export function getInvitableRoles(actorRole: UserRole): UserRole[] {
  if (!canManageMembers(actorRole)) {
    return [];
  }
  return getRolesInvitableRoles(actorRole);
}

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (!canManageMembers(actorRole)) {
    return false;
  }
  return getRolesInvitableRoles(actorRole).includes(targetRole);
}

export function canManageMember(
  actor: { id: string; role: UserRole },
  target: { id: string; role: UserRole }
): boolean {
  if (!canManageMembers(actor.role)) {
    return false;
  }
  if (actor.id === target.id) {
    return false;
  }
  if (target.role === UserRole.OWNER && actor.role !== UserRole.OWNER) {
    return false;
  }
  if (actor.role === UserRole.OWNER) {
    return target.role !== UserRole.OWNER;
  }
  return ROLE_HIERARCHY[actor.role] >= ROLE_HIERARCHY[target.role];
}

export function canChangeMemberRole(
  actor: { id: string; role: UserRole },
  target: { id: string; role: UserRole },
  nextRole: UserRole
): boolean {
  if (actor.id === target.id) {
    return false;
  }
  if (!canAssignRole(actor.role, nextRole)) {
    return false;
  }
  if (target.role === UserRole.OWNER) {
    return false;
  }
  if (!canManageMember(actor, target)) {
    return false;
  }
  if (nextRole === UserRole.OWNER) {
    return false;
  }
  return true;
}

export function compareRoleRank(role: UserRole): number {
  return ROLE_HIERARCHY[role];
}

export function roleHasWriteAccess(role: UserRole): boolean {
  return hasCapability(role, "ADD_CANDIDATES")
    || hasCapability(role, "CREATE_JOBS")
    || hasCapability(role, "MOVE_PIPELINE_STAGES")
    || hasCapability(role, "INVITE_USERS");
}

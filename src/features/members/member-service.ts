import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import type { UpdateMemberInput } from "@/lib/validations/members";
import {
  canChangeMemberRole,
  canManageMember,
  RECRUITER_ROLES,
} from "@/features/members/member-permissions";
import type {
  MemberStats,
  OrganisationMember,
  OrganisationMembersPayload,
  PendingInvitation,
} from "@/features/members/types";

const memberSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  department: true,
  isActive: true,
  createdAt: true,
} as const;

const invitationSelect = {
  id: true,
  email: true,
  role: true,
  department: true,
  personalMessage: true,
  expiresAt: true,
  createdAt: true,
  invitedBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
} as const;

function serializeMember(
  member: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: UserRole;
    department: string | null;
    isActive: boolean;
    createdAt: Date;
  }
): OrganisationMember {
  return {
    ...member,
    createdAt: member.createdAt.toISOString(),
  };
}

function serializeInvitation(
  invitation: {
    id: string;
    email: string;
    role: UserRole;
    department: string | null;
    personalMessage: string | null;
    expiresAt: Date;
    createdAt: Date;
    invitedBy: {
      id: string;
      firstName: string;
      lastName: string;
    };
  }
): PendingInvitation {
  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    department: invitation.department,
    personalMessage: invitation.personalMessage,
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
    invitedBy: invitation.invitedBy,
  };
}

export function calculateMemberStats(
  members: OrganisationMember[],
  pendingInvites: number
): MemberStats {
  return {
    totalMembers: members.length,
    activeRecruiters: members.filter(
      (member) =>
        member.isActive && RECRUITER_ROLES.includes(member.role)
    ).length,
    pendingInvites,
  };
}

export async function listOrganisationMembers(
  organisationId: string
): Promise<OrganisationMembersPayload> {
  const [members, invitations] = await Promise.all([
    prisma.user.findMany({
      where: { organisationId },
      select: memberSelect,
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    }),
    prisma.invitation.findMany({
      where: {
        organisationId,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: invitationSelect,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const serializedMembers = members.map(serializeMember);
  const serializedInvitations = invitations.map(serializeInvitation);

  return {
    members: serializedMembers,
    invitations: serializedInvitations,
    stats: calculateMemberStats(
      serializedMembers,
      serializedInvitations.length
    ),
  };
}

async function countActiveOwners(organisationId: string): Promise<number> {
  return prisma.user.count({
    where: {
      organisationId,
      role: UserRole.OWNER,
      isActive: true,
    },
  });
}

export async function updateOrganisationMember(
  organisationId: string,
  actor: { id: string; role: UserRole },
  memberId: string,
  data: UpdateMemberInput
) {
  const target = await prisma.user.findFirst({
    where: { id: memberId, organisationId },
    select: {
      id: true,
      role: true,
      isActive: true,
      email: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!target) {
    throw new AppError("Member not found", 404);
  }

  if (!canManageMember(actor, target)) {
    throw new AppError("You do not have permission to manage this member", 403);
  }

  if (data.role !== undefined) {
    if (!canChangeMemberRole(actor, target, data.role)) {
      throw new AppError("You do not have permission to assign this role", 403);
    }
  }

  if (data.isActive === false) {
    if (target.role === UserRole.OWNER) {
      const ownerCount = await countActiveOwners(organisationId);
      if (ownerCount <= 1) {
        throw new AppError("The final owner cannot be removed or deactivated", 400);
      }
    }
  }

  if (data.role !== undefined && target.role === UserRole.OWNER) {
    const ownerCount = await countActiveOwners(organisationId);
    if (ownerCount <= 1) {
      throw new AppError("The final owner cannot be demoted", 400);
    }
  }

  const updated = await prisma.user.update({
    where: { id: memberId },
    data: {
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.department !== undefined ? { department: data.department } : {}),
    },
    select: memberSelect,
  });

  await prisma.auditLog.create({
    data: {
      organisationId,
      userId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: memberId,
      metadata: {
        event: "member_updated",
        changes: data,
        targetEmail: target.email,
      },
    },
  });

  return serializeMember(updated);
}

export async function removeOrganisationMember(
  organisationId: string,
  actor: { id: string; role: UserRole },
  memberId: string
) {
  const target = await prisma.user.findFirst({
    where: { id: memberId, organisationId },
    select: {
      id: true,
      role: true,
      email: true,
    },
  });

  if (!target) {
    throw new AppError("Member not found", 404);
  }

  if (!canManageMember(actor, target)) {
    throw new AppError("You do not have permission to remove this member", 403);
  }

  if (target.role === UserRole.OWNER) {
    const ownerCount = await countActiveOwners(organisationId);
    if (ownerCount <= 1) {
      throw new AppError("The final owner cannot be removed", 400);
    }
  }

  await prisma.user.delete({
    where: { id: memberId },
  });

  await prisma.auditLog.create({
    data: {
      organisationId,
      userId: actor.id,
      action: "DELETE",
      entity: "User",
      entityId: memberId,
      metadata: {
        event: "member_removed",
        targetEmail: target.email,
      },
    },
  });
}

export async function listAuditLogs(organisationId: string, limit = 50) {
  const logs = await prisma.auditLog.findMany({
    where: { organisationId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    entity: log.entity,
    entityId: log.entityId,
    metadata: log.metadata,
    createdAt: log.createdAt.toISOString(),
    user: log.user
      ? {
          id: log.user.id,
          firstName: log.user.firstName,
          lastName: log.user.lastName,
          email: log.user.email,
        }
      : null,
  }));
}

export async function listAssignableMembers(organisationId: string) {
  return prisma.user.findMany({
    where: {
      organisationId,
      isActive: true,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: true,
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
}

export {
  serializeMember,
  serializeInvitation,
};

import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { generateToken, hashPassword } from "@/lib/auth/password";
import { splitFullName } from "@/lib/auth/name";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { InviteMemberInput } from "@/lib/validations/members";
import {
  buildInvitationUrl,
  buildMemberInviteEmailHtml,
  sendEmail,
} from "@/lib/email/send-email";
import {
  canAssignRole,
  canManageMembers,
} from "@/features/members/member-permissions";
import {
  serializeInvitation,
} from "@/features/members/member-service";
import { normalizeInviteEmail } from "@/lib/auth/invite-auth";
import {
  notifyWelcomeToWorkspace,
  safeNotify,
} from "@/lib/notifications/targeted-notifications";
import type {
  InvitationPreview,
  InviteMemberResult,
  ResendInvitationResult,
} from "@/features/members/types";

const INVITATION_EXPIRY_DAYS = 7;

function getInvitationExpiryDate(): Date {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITATION_EXPIRY_DAYS);
  return expiresAt;
}

function isPendingInvitation(invitation: {
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}) {
  return (
    invitation.acceptedAt === null &&
    invitation.revokedAt === null &&
    invitation.expiresAt > new Date()
  );
}

export async function createMemberInvitation(
  organisationId: string,
  actor: { id: string; role: import("@prisma/client").UserRole; firstName: string; lastName: string },
  input: InviteMemberInput
): Promise<InviteMemberResult> {
  if (!canManageMembers(actor.role)) {
    throw new AppError("You do not have permission to invite members", 403);
  }

  if (!canAssignRole(actor.role, input.role)) {
    throw new AppError("You do not have permission to invite users with this role", 403);
  }

  const existingMember = await prisma.user.findFirst({
    where: {
      organisationId,
      email: input.email,
      isActive: true,
    },
    select: { id: true },
  });

  if (existingMember) {
    throw new AppError("This person is already an active member of your organisation", 409);
  }

  const existingPending = await prisma.invitation.findFirst({
    where: {
      organisationId,
      email: input.email,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });

  if (existingPending) {
    throw new AppError("A pending invitation already exists for this email address", 409);
  }

  const organisation = await prisma.organisation.findUnique({
    where: { id: organisationId },
    select: { name: true },
  });

  if (!organisation) {
    throw new AppError("Organisation not found", 404);
  }

  const token = generateToken(48);
  const expiresAt = getInvitationExpiryDate();

  const invitation = await prisma.invitation.create({
    data: {
      email: input.email,
      role: input.role,
      department: input.department ?? null,
      personalMessage: input.personalMessage ?? null,
      token,
      expiresAt,
      organisationId,
      invitedById: actor.id,
    },
    select: {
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
    },
  });

  const inviteUrl = buildInvitationUrl(token);
  const emailResult = await sendEmail({
    to: input.email,
    subject: `You're invited to join ${organisation.name} on HireFlow AI`,
    html: buildMemberInviteEmailHtml({
      inviteeEmail: input.email,
      organisationName: organisation.name,
      invitedByName: `${actor.firstName} ${actor.lastName}`.trim(),
      roleLabel: ROLE_LABELS[input.role],
      inviteUrl,
      personalMessage: input.personalMessage,
      expiresInDays: INVITATION_EXPIRY_DAYS,
    }),
  });

  await prisma.auditLog.create({
    data: {
      organisationId,
      userId: actor.id,
      action: "CREATE",
      entity: "Invitation",
      entityId: invitation.id,
      metadata: {
        event: "member_invited",
        email: input.email,
        role: input.role,
        emailSent: emailResult.sent,
      },
    },
  });

  return {
    invitation: serializeInvitation(invitation),
    emailSent: emailResult.sent,
    developmentInviteUrl: emailResult.sent ? undefined : inviteUrl,
  };
}

export async function revokeMemberInvitation(
  organisationId: string,
  actor: { id: string; role: import("@prisma/client").UserRole },
  invitationId: string
) {
  if (!canManageMembers(actor.role)) {
    throw new AppError("You do not have permission to manage invitations", 403);
  }

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, organisationId },
  });

  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }

  if (!isPendingInvitation(invitation)) {
    throw new AppError("This invitation is no longer pending", 400);
  }

  await prisma.invitation.update({
    where: { id: invitationId },
    data: { revokedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      organisationId,
      userId: actor.id,
      action: "DELETE",
      entity: "Invitation",
      entityId: invitationId,
      metadata: {
        event: "invitation_cancelled",
        email: invitation.email,
      },
    },
  });
}

function assertInvitationResendable(invitation: {
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}) {
  if (invitation.acceptedAt) {
    throw new AppError("This invitation has already been accepted", 400);
  }

  if (invitation.revokedAt) {
    throw new AppError("This invitation has been cancelled", 400);
  }

  if (invitation.expiresAt <= new Date()) {
    throw new AppError("This invitation has expired", 400);
  }
}

export async function resendMemberInvitation(
  organisationId: string,
  actor: { id: string; role: import("@prisma/client").UserRole; firstName: string; lastName: string },
  invitationId: string
): Promise<ResendInvitationResult> {
  if (!canManageMembers(actor.role)) {
    throw new AppError("You do not have permission to manage invitations", 403);
  }

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, organisationId },
    include: {
      invitedBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
      organisation: {
        select: { name: true },
      },
    },
  });

  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }

  assertInvitationResendable(invitation);

  const token = generateToken(48);
  const expiresAt = getInvitationExpiryDate();
  const inviteUrl = buildInvitationUrl(token);
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);

  const emailResult = await sendEmail({
    to: invitation.email,
    subject: `Reminder: join ${invitation.organisation.name} on HireFlow AI`,
    html: buildMemberInviteEmailHtml({
      inviteeEmail: invitation.email,
      organisationName: invitation.organisation.name,
      invitedByName: `${actor.firstName} ${actor.lastName}`.trim(),
      roleLabel: ROLE_LABELS[invitation.role],
      inviteUrl,
      personalMessage: invitation.personalMessage ?? undefined,
      expiresInDays: INVITATION_EXPIRY_DAYS,
    }),
  });

  if (emailConfigured && !emailResult.sent) {
    throw new AppError(
      emailResult.error ??
        "Failed to send invitation email. The invitation link was not refreshed.",
      502
    );
  }

  const updated = await prisma.invitation.update({
    where: { id: invitationId },
    data: {
      token,
      expiresAt,
      revokedAt: null,
    },
    select: {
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
    },
  });

  const serializedInvitation = serializeInvitation(updated);

  if (emailConfigured) {
    return {
      success: true,
      delivery: "email",
      invitation: serializedInvitation,
    };
  }

  return {
    success: true,
    delivery: "development_link",
    inviteUrl,
    invitation: serializedInvitation,
  };
}

export async function getInvitationPreview(
  token: string
): Promise<InvitationPreview> {
  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: {
      organisation: { select: { name: true } },
      invitedBy: { select: { firstName: true, lastName: true } },
    },
  });

  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }

  const normalizedEmail = normalizeInviteEmail(invitation.email);
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      organisationId: true,
      isActive: true,
      createdAt: true,
    },
  });

  const hasExistingAccount = existingUser !== null;
  const belongsToOtherOrganisation =
    hasExistingAccount &&
    existingUser.organisationId !== invitation.organisationId;
  const isAlreadyMember =
    hasExistingAccount &&
    existingUser.organisationId === invitation.organisationId &&
    existingUser.isActive &&
    existingUser.createdAt < invitation.createdAt;

  return {
    email: invitation.email,
    role: invitation.role,
    department: invitation.department,
    organisationName: invitation.organisation.name,
    invitedByName: `${invitation.invitedBy.firstName} ${invitation.invitedBy.lastName}`.trim(),
    expiresAt: invitation.expiresAt.toISOString(),
    isExpired: invitation.expiresAt <= new Date(),
    isAccepted: invitation.acceptedAt !== null,
    isRevoked: invitation.revokedAt !== null,
    hasExistingAccount,
    isAlreadyMember,
    belongsToOtherOrganisation,
  };
}

export async function acceptMemberInvitation(options: {
  token: string;
  userId: string;
  userEmail: string;
}) {
  const invitation = await prisma.invitation.findUnique({
    where: { token: options.token },
    include: {
      organisation: { select: { name: true } },
    },
  });

  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }

  if (invitation.acceptedAt) {
    throw new AppError("This invitation has already been accepted", 400);
  }

  if (invitation.revokedAt) {
    throw new AppError("This invitation has been cancelled", 400);
  }

  if (invitation.expiresAt <= new Date()) {
    throw new AppError("This invitation has expired", 400);
  }

  if (
    normalizeInviteEmail(options.userEmail) !==
    normalizeInviteEmail(invitation.email)
  ) {
    throw new AppError(
      "Sign in with the email address that received this invitation",
      403
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: options.userId },
    select: {
      id: true,
      organisationId: true,
      email: true,
      isActive: true,
    },
  });

  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (user.organisationId !== invitation.organisationId) {
    throw new AppError(
      "Your account belongs to another organisation and cannot accept this invitation",
      409
    );
  }

  const existingActiveMember = await prisma.user.findFirst({
    where: {
      organisationId: invitation.organisationId,
      email: invitation.email,
      isActive: true,
      id: { not: user.id },
    },
    select: { id: true },
  });

  if (existingActiveMember) {
    throw new AppError("This invitation has already been used", 400);
  }

  const organisationName = invitation.organisation.name;

  const updated = await prisma.$transaction(async (tx) => {
    const acceptedInvitation = await tx.invitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });

    const member = await tx.user.update({
      where: { id: user.id },
      data: {
        role: invitation.role,
        department: invitation.department,
        isActive: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        organisationId: invitation.organisationId,
        userId: user.id,
        action: "UPDATE",
        entity: "Invitation",
        entityId: invitation.id,
        metadata: {
          event: "invitation_accepted",
          email: invitation.email,
          role: invitation.role,
        },
      },
    });

    return { acceptedInvitation, member, organisationName };
  });

  safeNotify(
    notifyWelcomeToWorkspace({
      organisationId: invitation.organisationId,
      userId: user.id,
      organisationName: updated.organisationName,
      role: invitation.role,
    })
  );

  return updated.member;
}

export async function registerWithInvitation(input: {
  inviteToken: string;
  fullName: string;
  email: string;
  password: string;
}) {
  const invitation = await prisma.invitation.findUnique({
    where: { token: input.inviteToken },
    include: {
      organisation: { select: { id: true, name: true } },
    },
  });

  if (!invitation) {
    throw new AppError("Invitation not found", 404);
  }

  if (invitation.acceptedAt) {
    throw new AppError("This invitation has already been accepted", 400);
  }

  if (invitation.revokedAt) {
    throw new AppError("This invitation has been cancelled", 400);
  }

  if (invitation.expiresAt <= new Date()) {
    throw new AppError("This invitation has expired", 400);
  }

  if (
    normalizeInviteEmail(input.email) !==
    normalizeInviteEmail(invitation.email)
  ) {
    throw new AppError("Use the email address that received this invitation", 400);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, organisationId: true },
  });

  if (existingUser) {
    throw new AppError(
      "An account with this email already exists. Sign in to accept the invitation.",
      409
    );
  }

  const { firstName, lastName } = splitFullName(input.fullName);
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email: input.email,
        firstName,
        lastName,
        passwordHash,
        role: invitation.role,
        department: invitation.department,
        organisationId: invitation.organisationId,
        isActive: true,
      },
    });

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        organisationId: invitation.organisationId,
        userId: createdUser.id,
        action: "CREATE",
        entity: "User",
        entityId: createdUser.id,
        metadata: {
          event: "invitation_registration",
          invitationId: invitation.id,
        },
      },
    });

    await tx.auditLog.create({
      data: {
        organisationId: invitation.organisationId,
        userId: createdUser.id,
        action: "UPDATE",
        entity: "Invitation",
        entityId: invitation.id,
        metadata: {
          event: "invitation_accepted",
          email: invitation.email,
          role: invitation.role,
        },
      },
    });

    return createdUser;
  });

  safeNotify(
    notifyWelcomeToWorkspace({
      organisationId: invitation.organisationId,
      userId: user.id,
      organisationName: invitation.organisation.name,
      role: invitation.role,
    })
  );

  return {
    user,
    organisationName: invitation.organisation.name,
  };
}

export function isInvitationUsable(invitation: {
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}) {
  return isPendingInvitation(invitation);
}

export async function findInvitationByToken(token: string) {
  return prisma.invitation.findUnique({ where: { token } });
}

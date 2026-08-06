import type { UserRole } from "@prisma/client";

export type OrganisationMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  department: string | null;
  isActive: boolean;
  createdAt: string;
};

export type PendingInvitation = {
  id: string;
  email: string;
  role: UserRole;
  department: string | null;
  personalMessage: string | null;
  expiresAt: string;
  createdAt: string;
  invitedBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
};

export type MemberStats = {
  totalMembers: number;
  activeRecruiters: number;
  pendingInvites: number;
};

export type OrganisationMembersPayload = {
  members: OrganisationMember[];
  invitations: PendingInvitation[];
  stats: MemberStats;
};

export type InviteMemberResult = {
  invitation: PendingInvitation;
  emailSent: boolean;
  developmentInviteUrl?: string;
};

export type ResendInvitationResult =
  | {
      success: true;
      delivery: "email";
      invitation: PendingInvitation;
    }
  | {
      success: true;
      delivery: "development_link";
      inviteUrl: string;
      invitation: PendingInvitation;
    };

export type InvitationPreview = {
  email: string;
  role: UserRole;
  department: string | null;
  organisationName: string;
  invitedByName: string;
  expiresAt: string;
  isExpired: boolean;
  isAccepted: boolean;
  isRevoked: boolean;
  /** Whether a HireFlow account exists for the invited email (no extra account details). */
  hasExistingAccount: boolean;
  /** Active member of the invited organisation who existed before the invitation was sent. */
  isAlreadyMember: boolean;
  /** Invited email belongs to an account in a different organisation. */
  belongsToOtherOrganisation: boolean;
};

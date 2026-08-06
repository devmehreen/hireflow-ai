jest.mock("@/lib/api/errors", () => ({
  AppError: class AppError extends Error {
    statusCode: number;
    constructor(message: string, statusCode = 400) {
      super(message);
      this.name = "AppError";
      this.statusCode = statusCode;
    }
  },
}));

jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      create: jest.fn(),
    },
    invitation: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    organisation: {
      findUnique: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/email/send-email", () => ({
  sendEmail: jest.fn(async () => ({ sent: false })),
  buildInvitationUrl: jest.fn((token: string) => `http://localhost:3000/invite/${token}`),
  buildMemberInviteEmailHtml: jest.fn(() => "<p>invite</p>"),
}));

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { inviteMemberSchema } from "@/lib/validations/members";
import {
  canAssignRole,
  canChangeMemberRole,
  canManageMember,
  canManageMembers,
  getInvitableRoles,
} from "@/features/members/member-permissions";
import {
  calculateMemberStats,
  listOrganisationMembers,
  updateOrganisationMember,
} from "@/features/members/member-service";
import {
  createMemberInvitation,
  getInvitationPreview,
  isInvitationUsable,
} from "@/features/members/invitation-service";

describe("member permissions", () => {
  it("allows owners and hr admins to manage members", () => {
    expect(canManageMembers(UserRole.OWNER)).toBe(true);
    expect(canManageMembers(UserRole.HR_ADMIN)).toBe(true);
    expect(canManageMembers(UserRole.RECRUITER)).toBe(false);
  });

  it("blocks recruiters from inviting or changing access", () => {
    expect(getInvitableRoles(UserRole.RECRUITER)).toEqual([]);
    expect(canAssignRole(UserRole.RECRUITER, UserRole.HIRING_MANAGER)).toBe(false);
    expect(canAssignRole(UserRole.RECRUITER, UserRole.VIEWER)).toBe(false);
  });

  it("prevents self escalation and owner management by non-owners", () => {
    expect(
      canManageMember(
        { id: "actor", role: UserRole.HR_ADMIN },
        { id: "actor", role: UserRole.HR_ADMIN }
      )
    ).toBe(false);

    expect(
      canManageMember(
        { id: "actor", role: UserRole.HR_ADMIN },
        { id: "owner", role: UserRole.OWNER }
      )
    ).toBe(false);
  });

  it("prevents assigning owner role through invitations", () => {
    expect(canAssignRole(UserRole.OWNER, UserRole.OWNER)).toBe(false);
    expect(canChangeMemberRole(
      { id: "owner", role: UserRole.OWNER },
      { id: "member", role: UserRole.RECRUITER },
      UserRole.OWNER
    )).toBe(false);
  });
});

describe("inviteMemberSchema", () => {
  it("accepts supported roles only", () => {
    expect(
      inviteMemberSchema.safeParse({
        email: "recruiter@example.com",
        role: UserRole.RECRUITER,
      }).success
    ).toBe(true);

    expect(
      inviteMemberSchema.safeParse({
        email: "viewer@example.com",
        role: UserRole.VIEWER,
      }).success
    ).toBe(true);

    expect(
      inviteMemberSchema.safeParse({
        email: "owner@example.com",
        role: UserRole.OWNER,
      }).success
    ).toBe(false);
  });
});

describe("listOrganisationMembers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads real members scoped to the organisation", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([
      {
        id: "user-1",
        firstName: "Jamie",
        lastName: "Singh",
        email: "jamie@example.com",
        role: UserRole.OWNER,
        department: null,
        isActive: true,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ] as never);
    jest.mocked(prisma.invitation.findMany).mockResolvedValue([] as never);

    const payload = await listOrganisationMembers("org-1");

    expect(payload.members).toHaveLength(1);
    expect(payload.members[0]?.email).toBe("jamie@example.com");
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organisationId: "org-1" },
      })
    );
  });

  it("calculates pending invite and active recruiter counts from real data", () => {
    const stats = calculateMemberStats(
      [
        {
          id: "1",
          firstName: "A",
          lastName: "Owner",
          email: "owner@example.com",
          role: UserRole.OWNER,
          department: null,
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "2",
          firstName: "R",
          lastName: "Recruiter",
          email: "recruiter@example.com",
          role: UserRole.RECRUITER,
          department: "TA",
          isActive: true,
          createdAt: "2026-01-02T00:00:00.000Z",
        },
        {
          id: "3",
          firstName: "I",
          lastName: "Inactive",
          email: "inactive@example.com",
          role: UserRole.HR_ADMIN,
          department: null,
          isActive: false,
          createdAt: "2026-01-03T00:00:00.000Z",
        },
      ],
      2
    );

    expect(stats.totalMembers).toBe(3);
    expect(stats.activeRecruiters).toBe(1);
    expect(stats.pendingInvites).toBe(2);
  });
});

describe("createMemberInvitation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("allows an owner to create an invitation", async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue({
      name: "Meridian Healthcare Group",
    } as never);
    jest.mocked(prisma.invitation.create).mockResolvedValue({
      id: "invite-1",
      email: "new.recruiter@example.com",
      role: UserRole.RECRUITER,
      department: "Talent Acquisition",
      personalMessage: null,
      expiresAt: new Date("2026-08-10T00:00:00.000Z"),
      createdAt: new Date("2026-08-01T00:00:00.000Z"),
      invitedBy: {
        id: "owner-1",
        firstName: "Alex",
        lastName: "Owner",
      },
    } as never);
    jest.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

    const result = await createMemberInvitation(
      "org-1",
      {
        id: "owner-1",
        role: UserRole.OWNER,
        firstName: "Alex",
        lastName: "Owner",
      },
      {
        email: "new.recruiter@example.com",
        role: UserRole.RECRUITER,
        department: "Talent Acquisition",
      }
    );

    expect(result.invitation.email).toBe("new.recruiter@example.com");
    expect(result.developmentInviteUrl).toContain("/invite/");
  });

  it("blocks inviting an existing active member", async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue({ id: "user-1" } as never);

    await expect(
      createMemberInvitation(
        "org-1",
        {
          id: "owner-1",
          role: UserRole.OWNER,
          firstName: "Alex",
          lastName: "Owner",
        },
        {
          email: "existing@example.com",
          role: UserRole.RECRUITER,
        }
      )
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("blocks duplicate pending invitations", async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue({ id: "invite-1" } as never);

    await expect(
      createMemberInvitation(
        "org-1",
        {
          id: "owner-1",
          role: UserRole.OWNER,
          firstName: "Alex",
          lastName: "Owner",
        },
        {
          email: "pending@example.com",
          role: UserRole.RECRUITER,
        }
      )
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe("updateOrganisationMember", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("prevents unauthorized roles from deactivating the owner", async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue({
      id: "owner-1",
      role: UserRole.OWNER,
      isActive: true,
      email: "owner@example.com",
      firstName: "Alex",
      lastName: "Owner",
    } as never);

    await expect(
      updateOrganisationMember(
        "org-1",
        { id: "admin-1", role: UserRole.HR_ADMIN },
        "owner-1",
        { isActive: false }
      )
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("prevents demoting an owner role", async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue({
      id: "owner-1",
      role: UserRole.OWNER,
      isActive: true,
      email: "owner@example.com",
      firstName: "Alex",
      lastName: "Owner",
    } as never);

    await expect(
      updateOrganisationMember(
        "org-1",
        { id: "owner-2", role: UserRole.OWNER },
        "owner-1",
        { role: UserRole.HR_ADMIN }
      )
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("invitation preview", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("marks expired invitations safely", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      email: "invitee@example.com",
      role: UserRole.RECRUITER,
      department: null,
      organisationId: "org-1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Taylor", lastName: "Admin" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const preview = await getInvitationPreview("expired-token");

    expect(preview.isExpired).toBe(true);
    expect(preview.hasExistingAccount).toBe(false);
    expect(isInvitationUsable({
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    })).toBe(false);
  });

  it("detects when the invited email already has an account", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      email: "existing@example.com",
      role: UserRole.RECRUITER,
      department: null,
      organisationId: "org-1",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2027-01-01T00:00:00.000Z"),
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Taylor", lastName: "Admin" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      organisationId: "org-1",
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    } as never);

    const preview = await getInvitationPreview("valid-token");

    expect(preview.hasExistingAccount).toBe(true);
    expect(preview.isAlreadyMember).toBe(true);
    expect(preview.belongsToOtherOrganisation).toBe(false);
  });

  it("detects new invitees without an existing account", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      email: "new@example.com",
      role: UserRole.VIEWER,
      department: "People",
      organisationId: "org-1",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2027-01-01T00:00:00.000Z"),
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Taylor", lastName: "Admin" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const preview = await getInvitationPreview("new-user-token");

    expect(preview.hasExistingAccount).toBe(false);
    expect(preview.isAlreadyMember).toBe(false);
    expect(preview.belongsToOtherOrganisation).toBe(false);
  });
});

describe("demo users removed", () => {
  it("does not include hardcoded demo team members in organisation payloads", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([
      {
        id: "seed-owner",
        firstName: "Jamie",
        lastName: "Singh",
        email: "owner@example.com",
        role: UserRole.OWNER,
        department: null,
        isActive: true,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ] as never);
    jest.mocked(prisma.invitation.findMany).mockResolvedValue([] as never);

    const payload = await listOrganisationMembers("org-1");
    const demoEmails = [
      "alex@company.com",
      "sarah@company.com",
      "james@company.com",
      "emma@company.com",
      "michael@company.com",
    ];

    expect(payload.members.some((member) => demoEmails.includes(member.email))).toBe(false);
  });
});

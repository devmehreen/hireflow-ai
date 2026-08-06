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
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    invitation: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    notification: {
      createMany: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    auditLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/auth/password", () => ({
  hashPassword: jest.fn(async () => "hashed-password"),
  generateToken: jest.fn(() => "generated-token"),
}));

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  buildInviteLoginUrl,
  buildInvitePagePath,
  buildInviteRegisterUrl,
  extractInviteTokenFromPath,
  inviteEmailsMatch,
  isInviteCallbackUrl,
  normalizeInviteEmail,
} from "@/lib/auth/invite-auth";
import {
  acceptMemberInvitation,
  getInvitationPreview,
  registerWithInvitation,
} from "@/features/members/invitation-service";

const pendingInvitation = {
  id: "inv-1",
  token: "invite-token",
  email: "invitee@example.com",
  role: UserRole.RECRUITER,
  department: "Engineering",
  organisationId: "org-1",
  createdAt: new Date("2026-06-01T00:00:00.000Z"),
  acceptedAt: null,
  revokedAt: null,
  expiresAt: new Date("2027-01-01T00:00:00.000Z"),
  organisation: { name: "Mehreen's Workspace" },
};

describe("invite auth helpers", () => {
  it("normalises and compares emails safely", () => {
    expect(normalizeInviteEmail("  Invitee@Example.com ")).toBe(
      "invitee@example.com"
    );
    expect(inviteEmailsMatch("Invitee@Example.com", "invitee@example.com")).toBe(
      true
    );
    expect(inviteEmailsMatch("other@example.com", "invitee@example.com")).toBe(
      false
    );
  });

  it("builds invite-aware auth URLs that preserve the token", () => {
    expect(buildInvitePagePath("abc123")).toBe("/invite/abc123");
    expect(buildInviteRegisterUrl("abc123")).toBe("/register?invite=abc123");
    expect(buildInviteLoginUrl("abc123", "invitee@example.com")).toBe(
      "/login?email=invitee%40example.com&callbackUrl=%2Finvite%2Fabc123"
    );
    expect(extractInviteTokenFromPath("/invite/abc123")).toBe("abc123");
    expect(isInviteCallbackUrl("/invite/abc123")).toBe(true);
    expect(isInviteCallbackUrl("/dashboard")).toBe(false);
  });
});

describe("getInvitationPreview account detection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("routes existing accounts to sign-in and new emails to sign-up", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Taylor", lastName: "Admin" },
    } as never);

    jest.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    const newInvitee = await getInvitationPreview("invite-token");
    expect(newInvitee.hasExistingAccount).toBe(false);

    jest.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      organisationId: "org-1",
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    } as never);
    const existingInvitee = await getInvitationPreview("invite-token");
    expect(existingInvitee.hasExistingAccount).toBe(true);
  });

  it("flags accounts that belong to another organisation", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Taylor", lastName: "Admin" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      organisationId: "org-other",
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    } as never);

    const preview = await getInvitationPreview("invite-token");

    expect(preview.belongsToOtherOrganisation).toBe(true);
  });
});

describe("registerWithInvitation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates the account without auto-accepting the invitation", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      organisation: { id: "org-1", name: "Acme" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        user: {
          create: jest.fn().mockResolvedValue({
            id: "user-1",
            email: "invitee@example.com",
          }),
        },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        invitation: { update: jest.fn() },
      } as never)
    );

    const result = await registerWithInvitation({
      inviteToken: "invite-token",
      fullName: "Jamie Singh",
      email: "invitee@example.com",
      password: "Password123!",
    });

    expect(result.user.email).toBe("invitee@example.com");
    expect(result.organisationName).toBe("Acme");
  });

  it("blocks registration when an account already exists", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      organisation: { id: "org-1", name: "Acme" },
    } as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "existing-user",
      organisationId: "org-1",
    } as never);

    await expect(
      registerWithInvitation({
        inviteToken: "invite-token",
        fullName: "Jamie Singh",
        email: "invitee@example.com",
        password: "Password123!",
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      message: expect.stringContaining("already exists"),
    });
  });
});

describe("acceptMemberInvitation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("accepts a matching account and applies the invited role", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue(
      pendingInvitation as never
    );
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      organisationId: "org-1",
      email: "invitee@example.com",
      isActive: true,
    } as never);
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "user-1" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 } as never);
    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        invitation: {
          update: jest.fn().mockResolvedValue({
            ...pendingInvitation,
            acceptedAt: new Date(),
          }),
        },
        user: {
          update: jest.fn().mockResolvedValue({
            id: "user-1",
            firstName: "Jamie",
            lastName: "Singh",
            email: "invitee@example.com",
            role: UserRole.RECRUITER,
            department: "Engineering",
            isActive: true,
            createdAt: new Date(),
          }),
        },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      } as never)
    );

    const member = await acceptMemberInvitation({
      token: "invite-token",
      userId: "user-1",
      userEmail: "invitee@example.com",
    });

    expect(member.role).toBe(UserRole.RECRUITER);
    expect(member.department).toBe("Engineering");
  });

  it("blocks mismatched authenticated emails", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue(
      pendingInvitation as never
    );

    await expect(
      acceptMemberInvitation({
        token: "invite-token",
        userId: "user-1",
        userEmail: "wrong@example.com",
      })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("blocks cross-organisation acceptance", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue(
      pendingInvitation as never
    );
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      organisationId: "org-other",
      email: "invitee@example.com",
      isActive: true,
    } as never);

    await expect(
      acceptMemberInvitation({
        token: "invite-token",
        userId: "user-1",
        userEmail: "invitee@example.com",
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("blocks expired invitations", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    } as never);

    await expect(
      acceptMemberInvitation({
        token: "invite-token",
        userId: "user-1",
        userEmail: "invitee@example.com",
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("expired"),
    });
  });

  it("blocks already accepted invitations", async () => {
    jest.mocked(prisma.invitation.findUnique).mockResolvedValue({
      ...pendingInvitation,
      acceptedAt: new Date("2026-07-01T00:00:00.000Z"),
    } as never);

    await expect(
      acceptMemberInvitation({
        token: "invite-token",
        userId: "user-1",
        userEmail: "invitee@example.com",
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("already been accepted"),
    });
  });
});

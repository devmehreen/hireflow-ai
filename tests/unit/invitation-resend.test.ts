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
    },
    invitation: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock("@/lib/email/send-email", () => ({
  sendEmail: jest.fn(),
  buildInvitationUrl: jest.fn((token: string) => `http://localhost:3000/invite/${token}`),
  buildMemberInviteEmailHtml: jest.fn(() => "<p>invite</p>"),
}));

jest.mock("@/lib/auth/password", () => ({
  generateToken: jest.fn(() => "new-resend-token"),
  hashPassword: jest.fn(),
}));

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendEmail } from "@/lib/email/send-email";
import { generateToken } from "@/lib/auth/password";
import {
  getInvitationPreview,
  resendMemberInvitation,
} from "@/features/members/invitation-service";

const actor = {
  id: "owner-1",
  role: UserRole.OWNER,
  firstName: "Alex",
  lastName: "Owner",
};

const pendingInvitation = {
  id: "invite-1",
  email: "invitee@example.com",
  role: UserRole.RECRUITER,
  department: "People",
  personalMessage: null,
  token: "old-token",
  organisationId: "org-1",
  acceptedAt: null,
  revokedAt: null,
  expiresAt: new Date("2027-01-01T00:00:00.000Z"),
  createdAt: new Date("2026-06-01T00:00:00.000Z"),
  invitedBy: {
    id: "owner-1",
    firstName: "Alex",
    lastName: "Owner",
  },
  organisation: {
    name: "Acme",
  },
};

const serializedInvitation = {
  id: "invite-1",
  email: "invitee@example.com",
  role: UserRole.RECRUITER,
  department: "People",
  personalMessage: null,
  expiresAt: "2027-01-08T00:00:00.000Z",
  createdAt: "2026-06-01T00:00:00.000Z",
  invitedBy: pendingInvitation.invitedBy,
};

describe("resendMemberInvitation", () => {
  const originalResendKey = process.env.RESEND_API_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.RESEND_API_KEY;
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue(
      pendingInvitation as never
    );
    jest.mocked(prisma.invitation.update).mockResolvedValue({
      ...pendingInvitation,
      token: "new-resend-token",
      expiresAt: new Date("2027-01-08T00:00:00.000Z"),
    } as never);
    jest.mocked(sendEmail).mockResolvedValue({ sent: false });
  });

  afterEach(() => {
    if (originalResendKey) {
      process.env.RESEND_API_KEY = originalResendKey;
    } else {
      delete process.env.RESEND_API_KEY;
    }
  });

  it("returns a development link when email delivery is not configured", async () => {
    const result = await resendMemberInvitation("org-1", actor, "invite-1");

    expect(result).toEqual({
      success: true,
      delivery: "development_link",
      inviteUrl: "http://localhost:3000/invite/new-resend-token",
      invitation: expect.objectContaining({
        id: "invite-1",
        email: "invitee@example.com",
      }),
    });
    expect(generateToken).toHaveBeenCalledWith(48);
    expect(prisma.invitation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "invite-1" },
        data: expect.objectContaining({
          token: "new-resend-token",
        }),
      })
    );
  });

  it("does not expose a development URL when email delivery succeeds", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    jest.mocked(sendEmail).mockResolvedValue({ sent: true });

    const result = await resendMemberInvitation("org-1", actor, "invite-1");

    expect(result).toEqual({
      success: true,
      delivery: "email",
      invitation: expect.objectContaining({ id: "invite-1" }),
    });
    expect(result).not.toHaveProperty("inviteUrl");
  });

  it("keeps the invitation unchanged when email delivery fails", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    jest.mocked(sendEmail).mockResolvedValue({
      sent: false,
      error: "Resend rejected the message",
    });

    await expect(
      resendMemberInvitation("org-1", actor, "invite-1")
    ).rejects.toMatchObject({
      statusCode: 502,
      message: expect.stringContaining("Resend rejected the message"),
    });

    expect(prisma.invitation.update).not.toHaveBeenCalled();
  });

  it("blocks unauthorised users from resending invitations", async () => {
    await expect(
      resendMemberInvitation(
        "org-1",
        { ...actor, role: UserRole.RECRUITER },
        "invite-1"
      )
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("blocks resending invitations from another organisation", async () => {
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue(null);

    await expect(
      resendMemberInvitation("org-other", actor, "invite-1")
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("blocks resending accepted invitations", async () => {
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue({
      ...pendingInvitation,
      acceptedAt: new Date("2026-07-01T00:00:00.000Z"),
    } as never);

    await expect(
      resendMemberInvitation("org-1", actor, "invite-1")
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("already been accepted"),
    });
  });

  it("blocks resending cancelled invitations", async () => {
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue({
      ...pendingInvitation,
      revokedAt: new Date("2026-07-01T00:00:00.000Z"),
    } as never);

    await expect(
      resendMemberInvitation("org-1", actor, "invite-1")
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("cancelled"),
    });
  });

  it("blocks resending expired invitations", async () => {
    jest.mocked(prisma.invitation.findFirst).mockResolvedValue({
      ...pendingInvitation,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    } as never);

    await expect(
      resendMemberInvitation("org-1", actor, "invite-1")
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("expired"),
    });
  });

  it("invalidates the previous token after a successful resend", async () => {
    await resendMemberInvitation("org-1", actor, "invite-1");

    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.invitation.findUnique).mockResolvedValueOnce({
      email: "invitee@example.com",
      role: UserRole.RECRUITER,
      department: "People",
      organisationId: "org-1",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2027-01-08T00:00:00.000Z"),
      organisation: { name: "Acme" },
      invitedBy: { firstName: "Alex", lastName: "Owner" },
    } as never);
    await expect(getInvitationPreview("new-resend-token")).resolves.toEqual(
      expect.objectContaining({ email: "invitee@example.com" })
    );

    jest.mocked(prisma.invitation.findUnique).mockResolvedValueOnce(null);
    await expect(getInvitationPreview("old-token")).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});

describe("copyTextToClipboard", () => {
  it("copies text using the clipboard API when available", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    const { copyTextToClipboard } = await import("@/lib/clipboard/copy-text");
    await expect(copyTextToClipboard("http://localhost:3000/invite/token")).resolves.toBe(
      true
    );
    expect(writeText).toHaveBeenCalledWith("http://localhost:3000/invite/token");
  });
});

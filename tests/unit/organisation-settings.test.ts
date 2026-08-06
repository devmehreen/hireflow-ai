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
    organisation: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    invitation: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { organisationNameUpdateSchema } from "@/lib/validations/organisation";
import { updateOrganisationName } from "@/features/organisations/organisation-service";
import { getInvitationPreview } from "@/features/members/invitation-service";
import { applySessionUpdateToToken } from "@/lib/auth/session-update";

describe("organisationNameUpdateSchema", () => {
  it("accepts a valid organisation name", () => {
    expect(
      organisationNameUpdateSchema.safeParse({
        name: "Mehreen's Workspace",
      }).success
    ).toBe(true);
  });

  it("rejects empty names", () => {
    expect(
      organisationNameUpdateSchema.safeParse({
        name: "   ",
      }).success
    ).toBe(false);
  });

  it("rejects unsupported fields", () => {
    expect(
      organisationNameUpdateSchema.safeParse({
        name: "Acme Corp",
        organisationId: "org-other",
      }).success
    ).toBe(false);
  });
});

describe("updateOrganisationName", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("allows an owner to rename the workspace", async () => {
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue({
      id: "org-1",
      name: "Mehreen's Workspace",
    } as never);

    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        organisation: {
          update: jest.fn().mockResolvedValue({
            id: "org-1",
            name: "Northbridge Health",
          }),
        },
        auditLog: {
          create: jest.fn().mockResolvedValue({}),
        },
      } as never)
    );

    const updated = await updateOrganisationName("org-1", "owner-1", {
      name: "Northbridge Health",
    });

    expect(updated.name).toBe("Northbridge Health");
  });

  it("records an audit log entry with previous and new names", async () => {
    const auditCreate = jest.fn().mockResolvedValue({});
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue({
      id: "org-1",
      name: "Mehreen's Workspace",
    } as never);

    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        organisation: {
          update: jest.fn().mockResolvedValue({
            id: "org-1",
            name: "Northbridge Health",
          }),
        },
        auditLog: { create: auditCreate },
      } as never)
    );

    await updateOrganisationName("org-1", "owner-1", {
      name: "Northbridge Health",
    });

    expect(auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organisationId: "org-1",
        userId: "owner-1",
        action: "UPDATE",
        entity: "Organisation",
        metadata: {
          event: "organisation_renamed",
          previousName: "Mehreen's Workspace",
          newName: "Northbridge Health",
        },
      }),
    });
  });

  it("prevents updating another organisation", async () => {
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue(null);

    await expect(
      updateOrganisationName("org-other", "owner-1", {
        name: "Hacked Workspace",
      })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("trims whitespace before saving", async () => {
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue({
      id: "org-1",
      name: "Old Name",
    } as never);

    const orgUpdate = jest.fn().mockResolvedValue({
      id: "org-1",
      name: "Northbridge Health",
    });

    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        organisation: { update: orgUpdate },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      } as never)
    );

    await updateOrganisationName("org-1", "owner-1", {
      name: "  Northbridge Health  ",
    });

    expect(orgUpdate).toHaveBeenCalledWith({
      where: { id: "org-1" },
      data: { name: "Northbridge Health" },
      select: { id: true, name: true },
    });
  });
});

describe("organisation rename permissions", () => {
  it("allows owners to manage organisation settings", () => {
    expect(hasPermission(UserRole.OWNER, "MANAGE_SETTINGS")).toBe(true);
  });

  it("allows HR admins to manage organisation settings", () => {
    expect(hasPermission(UserRole.HR_ADMIN, "MANAGE_SETTINGS")).toBe(true);
  });

  it("blocks recruiters from renaming the workspace", () => {
    expect(hasPermission(UserRole.RECRUITER, "MANAGE_SETTINGS")).toBe(false);
  });

  it("blocks viewers from renaming the workspace", () => {
    expect(hasPermission(UserRole.VIEWER, "MANAGE_SETTINGS")).toBe(false);
  });
});

describe("applySessionUpdateToToken organisation name", () => {
  it("updates organisationName from a flat session update payload", () => {
    const token: { organisationName?: string } = {
      organisationName: "Mehreen's Workspace",
    };

    applySessionUpdateToToken(token, {
      organisationName: "Northbridge Health",
    });

    expect(token.organisationName).toBe("Northbridge Health");
  });
});

describe("invitation preview after organisation rename", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns the current organisation name from the database", async () => {
    jest.mocked(prisma.organisation.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const invitationFindUnique = jest.fn().mockResolvedValue({
      email: "invitee@example.com",
      role: UserRole.RECRUITER,
      department: null,
      organisationId: "org-1",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2027-01-01T00:00:00.000Z"),
      token: "invite-token",
      organisation: { name: "Northbridge Health" },
      invitedBy: { firstName: "Mehreen", lastName: "Ali" },
    });

    jest.mocked(prisma.invitation.findUnique).mockImplementation(
      invitationFindUnique as never
    );

    const preview = await getInvitationPreview("invite-token");

    expect(preview.organisationName).toBe("Northbridge Health");
    expect(invitationFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { token: "invite-token" },
      })
    );
  });
});

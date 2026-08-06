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
      update: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import { profileUpdateSchema } from "@/lib/validations/profile";
import {
  buildProfileDisplayName,
  getProfileInitials,
  updateUserProfile,
} from "@/features/users/user-profile-service";

describe("profileUpdateSchema", () => {
  it("accepts valid first and last names", () => {
    expect(
      profileUpdateSchema.safeParse({
        firstName: "Sarah",
        lastName: "O'Connor-Smith",
      }).success
    ).toBe(true);
  });

  it("rejects empty values", () => {
    expect(
      profileUpdateSchema.safeParse({
        firstName: "   ",
        lastName: "Chen",
      }).success
    ).toBe(false);
  });

  it("rejects unsupported fields such as role or email", () => {
    expect(
      profileUpdateSchema.safeParse({
        firstName: "Sarah",
        lastName: "Chen",
        email: "hacker@example.com",
        role: "OWNER",
      }).success
    ).toBe(false);
  });
});

describe("updateUserProfile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates first and last name for the authenticated user", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Chen",
    } as never);

    jest.mocked(prisma.user.update).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Mitchell",
    } as never);

    const updated = await updateUserProfile("user-1", {
      firstName: "Sarah",
      lastName: "Mitchell",
    });

    expect(updated.firstName).toBe("Sarah");
    expect(updated.lastName).toBe("Mitchell");
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1" },
        data: {
          firstName: "Sarah",
          lastName: "Mitchell",
        },
      })
    );
  });

  it("does not change email or role", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Chen",
    } as never);

    jest.mocked(prisma.user.update).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Mitchell",
    } as never);

    const updated = await updateUserProfile("user-1", {
      firstName: "Sarah",
      lastName: "Mitchell",
    });

    expect(updated.email).toBe("sarah@example.com");
    expect(updated.role).toBe("RECRUITER");
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({
          email: expect.anything(),
          role: expect.anything(),
          organisationId: expect.anything(),
        }),
      })
    );
  });

  it("only updates the requested user id and cannot target another user through the service", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(
      updateUserProfile("other-user", {
        firstName: "Alex",
        lastName: "Morgan",
      })
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("profile display helpers", () => {
  it("builds the displayed name after save", () => {
    expect(buildProfileDisplayName("Sarah", "Mitchell")).toBe("Sarah Mitchell");
  });

  it("builds initials after save", () => {
    expect(getProfileInitials("Sarah", "Mitchell")).toBe("SM");
  });
});

describe("applySessionUpdateToToken", () => {
  it("updates first and last name from a flat session update payload", async () => {
    const { applySessionUpdateToToken } = await import("@/lib/auth/session-update");
    const token: { firstName?: string; lastName?: string } = {
      firstName: "Sarah",
      lastName: "Chen",
    };

    applySessionUpdateToToken(token, {
      firstName: "Sarah",
      lastName: "Mitchell",
    });

    expect(token.firstName).toBe("Sarah");
    expect(token.lastName).toBe("Mitchell");
  });

  it("updates names from a nested session.user payload", async () => {
    const { applySessionUpdateToToken } = await import("@/lib/auth/session-update");
    const token: { firstName?: string; lastName?: string } = {
      firstName: "Sarah",
      lastName: "Chen",
    };

    applySessionUpdateToToken(token, {
      user: {
        firstName: "Jamie",
        lastName: "Singh",
      },
    });

    expect(token.firstName).toBe("Jamie");
    expect(token.lastName).toBe("Singh");
  });

  it("trims are persisted through the profile service update", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Chen",
    } as never);

    jest.mocked(prisma.user.update).mockResolvedValue({
      id: "user-1",
      email: "sarah@example.com",
      role: "RECRUITER",
      organisationId: "org-1",
      firstName: "Sarah",
      lastName: "Mitchell",
    } as never);

    await updateUserProfile("user-1", {
      firstName: "  Sarah  ",
      lastName: "  Mitchell  ",
    });

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          firstName: "Sarah",
          lastName: "Mitchell",
        },
      })
    );
  });
});

import type { UserRole } from "@prisma/client";

type SessionTokenFields = {
  firstName?: string;
  lastName?: string;
  role?: UserRole;
  organisationName?: string;
};

export function applySessionUpdateToToken(
  token: SessionTokenFields,
  session: unknown
): void {
  if (!session || typeof session !== "object") {
    return;
  }

  const updateData = session as Record<string, unknown>;
  const nestedUser =
    updateData.user && typeof updateData.user === "object"
      ? (updateData.user as Record<string, unknown>)
      : null;
  const patch = nestedUser ?? updateData;

  if (typeof patch.firstName === "string") {
    token.firstName = patch.firstName;
  }

  if (typeof patch.lastName === "string") {
    token.lastName = patch.lastName;
  }

  if (typeof patch.role === "string") {
    token.role = patch.role as UserRole;
  }

  if (typeof patch.organisationName === "string") {
    token.organisationName = patch.organisationName;
  }
}

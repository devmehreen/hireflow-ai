import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import type { ProfileUpdateInput } from "@/lib/validations/profile";

export async function updateUserProfile(
  userId: string,
  data: ProfileUpdateInput
) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      organisationId: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!existing) {
    throw new AppError("User not found", 404);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
    },
    select: {
      id: true,
      email: true,
      role: true,
      organisationId: true,
      firstName: true,
      lastName: true,
    },
  });

  return updated;
}

export function buildProfileDisplayName(
  firstName: string,
  lastName: string
) {
  return `${firstName} ${lastName}`.trim();
}

export function getProfileInitials(firstName: string, lastName: string) {
  const first = firstName.trim().charAt(0);
  const last = lastName.trim().charAt(0);
  return `${first}${last}`.toUpperCase();
}

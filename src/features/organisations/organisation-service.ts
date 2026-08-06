import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import type { OrganisationNameUpdateInput } from "@/lib/validations/organisation";

export async function updateOrganisationName(
  organisationId: string,
  actorUserId: string,
  data: OrganisationNameUpdateInput
) {
  const organisation = await prisma.organisation.findUnique({
    where: { id: organisationId },
    select: { id: true, name: true },
  });

  if (!organisation) {
    throw new AppError("Organisation not found", 404);
  }

  const name = data.name.trim();

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.organisation.update({
      where: { id: organisationId },
      data: { name },
      select: { id: true, name: true },
    });

    if (name !== organisation.name) {
      await tx.auditLog.create({
        data: {
          organisationId,
          userId: actorUserId,
          action: "UPDATE",
          entity: "Organisation",
          entityId: organisationId,
          metadata: {
            event: "organisation_renamed",
            previousName: organisation.name,
            newName: name,
          },
        },
      });
    }

    return result;
  });

  return updated;
}

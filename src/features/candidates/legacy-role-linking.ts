import { prisma } from "@/lib/db/prisma";
import { assertJobLinkable } from "@/features/applications/linkable-job";

export async function findExactOpenJobForLegacyRole(
  organisationId: string,
  appliedRole?: string | null
) {
  const legacyRole = appliedRole?.trim();
  if (!legacyRole) return null;

  return prisma.job.findFirst({
    where: {
      organisationId,
      status: "OPEN",
      title: { equals: legacyRole, mode: "insensitive" },
    },
    select: {
      id: true,
      title: true,
      status: true,
      department: true,
      location: true,
    },
  });
}

export async function getLinkableJob(
  organisationId: string,
  jobId: string
) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, organisationId },
    select: { id: true, status: true, title: true },
  });

  if (!job) {
    return null;
  }

  assertJobLinkable(job.status);
  return job;
}

import { PrismaClient } from "@prisma/client";
import { resolveYearsOfExperience } from "../../src/features/candidates/years-of-experience";

const prisma = new PrismaClient();

async function main() {
  const candidates = await prisma.candidate.findMany({
    select: {
      id: true,
      firstName: true,
      lastName: true,
      yearsOfExperience: true,
      summary: true,
      employmentHistory: true,
    },
  });

  let updated = 0;

  for (const candidate of candidates) {
    const resolved = resolveYearsOfExperience({
      employmentHistory: Array.isArray(candidate.employmentHistory)
        ? (candidate.employmentHistory as Array<{
            startDate?: string | null;
            endDate?: string | null;
            current?: boolean | null;
            title?: string | null;
            company?: string | null;
            description?: string | null;
          }>)
        : [],
      professionalSummary: candidate.summary,
      cvText: candidate.summary,
    });

    if (resolved.yearsExperience === candidate.yearsOfExperience) continue;

    await prisma.candidate.update({
      where: { id: candidate.id },
      data: { yearsOfExperience: resolved.yearsExperience },
    });

    console.log(
      `${candidate.firstName} ${candidate.lastName}: ${candidate.yearsOfExperience ?? "null"} -> ${resolved.yearsExperience ?? "null"} (${resolved.yearsExperienceSource})`
    );
    updated += 1;
  }

  console.log(`Updated ${updated} candidate(s).`);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });

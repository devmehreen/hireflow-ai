import { PrismaClient } from "@prisma/client";
import { buildDuplicateCleanupPlan } from "../../src/features/candidates/job-match-duplicate-cleanup";

const prisma = new PrismaClient();

async function main() {
  const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT indexname
    FROM pg_indexes
    WHERE tablename = 'CandidateJobMatchAnalysis'
      AND indexname LIKE '%organisationId_candidateId_jobId%'
  `;

  console.log("Unique index present:", indexes.length > 0 ? indexes[0]?.indexname : false);

  const rows = await prisma.candidateJobMatchAnalysis.findMany({
    select: {
      id: true,
      candidateId: true,
      organisationId: true,
      jobId: true,
      matchScore: true,
      recommendation: true,
      analysisJson: true,
      createdAt: true,
    },
  });

  const { duplicateGroups, duplicateRows } = buildDuplicateCleanupPlan(rows);
  console.log("Total rows:", rows.length);
  console.log("Duplicate groups:", duplicateGroups);
  console.log("Duplicate rows:", duplicateRows);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { PrismaClient } from "@prisma/client";
import {
  buildDuplicateCleanupPlan,
  isValidCompletedJobMatchAnalysis,
  type JobMatchAnalysisRow,
} from "../../src/features/candidates/job-match-duplicate-cleanup";

const prisma = new PrismaClient();

async function loadAnalysisRows(hasJobId: boolean): Promise<JobMatchAnalysisRow[]> {
  if (hasJobId) {
    return (await prisma.candidateJobMatchAnalysis.findMany({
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
      orderBy: { createdAt: "desc" },
    })) as JobMatchAnalysisRow[];
  }

  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      candidateId: string;
      organisationId: string;
      matchScore: number;
      recommendation: string;
      analysisJson: unknown;
      createdAt: Date;
    }>
  >`
    SELECT
      "id",
      "candidateId",
      "organisationId",
      "matchScore",
      "recommendation",
      "analysisJson",
      "createdAt"
    FROM "CandidateJobMatchAnalysis"
    ORDER BY "createdAt" DESC
  `;

  return rows.map((row) => ({
    ...row,
    jobId: null,
  }));
}

async function main() {
  const apply = process.argv.includes("--apply");

  const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'CandidateJobMatchAnalysis'
    ORDER BY ordinal_position
  `;

  const columnNames = columns.map((column) => column.column_name);
  const hasJobId = columnNames.includes("jobId");

  console.log("=== CandidateJobMatchAnalysis duplicate check ===");
  console.log(`Columns present: ${columnNames.join(", ")}`);
  console.log(`jobId column exists: ${hasJobId}`);

  const allRows = await loadAnalysisRows(hasJobId);

  console.log(`Total rows: ${allRows.length}`);

  const { duplicateGroups, duplicateRows, plans } = buildDuplicateCleanupPlan(allRows);

  console.log(`Duplicate groups: ${duplicateGroups}`);
  console.log(`Duplicate rows to remove: ${duplicateRows}`);
  console.log("");

  if (plans.length === 0) {
    console.log("No duplicate groups found. Safe to apply unique constraint.");
    return;
  }

  for (const plan of plans) {
    const [organisationId, candidateId, jobIdLabel] = plan.key.split("::");
    console.log(
      `Group organisationId=${organisationId} candidateId=${candidateId} jobId=${jobIdLabel}`
    );
    console.log(
      `  KEEP  id=${plan.keep.id} createdAt=${plan.keep.createdAt.toISOString()} valid=${isValidCompletedJobMatchAnalysis(plan.keep)} score=${plan.keep.matchScore}`
    );
    for (const row of plan.remove) {
      console.log(
        `  DELETE id=${row.id} createdAt=${row.createdAt.toISOString()} valid=${isValidCompletedJobMatchAnalysis(row)} score=${row.matchScore}`
      );
    }
    console.log("");
  }

  if (!apply) {
    console.log("Dry run only. Re-run with --apply to delete duplicate rows.");
    return;
  }

  const idsToDelete = plans.flatMap((plan) => plan.remove.map((row) => row.id));
  if (idsToDelete.length === 0) {
    console.log("Nothing to delete.");
    return;
  }

  const result = await prisma.candidateJobMatchAnalysis.deleteMany({
    where: { id: { in: idsToDelete } },
  });

  console.log(`Deleted ${result.count} duplicate rows.`);
  console.log(`Retained ${plans.length} analysis rows (one per duplicate group).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

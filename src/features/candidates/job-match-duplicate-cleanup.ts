import { jobMatchResultSchema } from "@/lib/validations/job-match";

export type JobMatchAnalysisRow = {
  id: string;
  candidateId: string;
  organisationId: string;
  jobId: string | null;
  matchScore: number;
  recommendation: string;
  analysisJson: unknown;
  createdAt: Date;
};

export function isValidCompletedJobMatchAnalysis(row: JobMatchAnalysisRow): boolean {
  if (row.matchScore < 0 || row.matchScore > 100) return false;
  return jobMatchResultSchema.safeParse(row.analysisJson).success;
}

function analysisRank(row: JobMatchAnalysisRow): [number, number, number] {
  const valid = isValidCompletedJobMatchAnalysis(row) ? 1 : 0;
  const createdAt = row.createdAt.getTime();
  return [valid, createdAt, row.matchScore];
}

function compareAnalyses(a: JobMatchAnalysisRow, b: JobMatchAnalysisRow): number {
  const rankA = analysisRank(a);
  const rankB = analysisRank(b);

  for (let index = 0; index < rankA.length; index += 1) {
    if (rankA[index] !== rankB[index]) {
      return rankB[index] - rankA[index];
    }
  }

  return 0;
}

export function jobMatchAnalysisGroupKey(
  row: Pick<JobMatchAnalysisRow, "organisationId" | "candidateId" | "jobId">
) {
  return `${row.organisationId}::${row.candidateId}::${row.jobId ?? "NULL"}`;
}

export function selectAnalysesToKeep(rows: JobMatchAnalysisRow[]) {
  const sorted = [...rows].sort(compareAnalyses);
  const keep = sorted[0]!;
  const remove = sorted.slice(1);
  return { keep, remove };
}

export function buildDuplicateCleanupPlan(rows: JobMatchAnalysisRow[]) {
  const grouped = new Map<string, JobMatchAnalysisRow[]>();

  for (const row of rows) {
    const key = jobMatchAnalysisGroupKey(row);
    const existing = grouped.get(key) ?? [];
    existing.push(row);
    grouped.set(key, existing);
  }

  const duplicateGroups = [...grouped.entries()].filter(([, groupRows]) => groupRows.length > 1);

  const plans = duplicateGroups.map(([key, groupRows]) => ({
    key,
    ...selectAnalysesToKeep(groupRows),
  }));

  const duplicateRows = plans.reduce((total, plan) => total + plan.remove.length, 0);

  return {
    duplicateGroups: duplicateGroups.length,
    duplicateRows,
    plans,
  };
}

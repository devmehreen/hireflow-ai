export type JobMatchScoreKey = `${string}:${string}`;

export type JobMatchAnalysisEntry = {
  matchScore: number;
  recommendation: string;
};

export function jobMatchScoreKey(candidateId: string, jobId: string): JobMatchScoreKey {
  return `${candidateId}:${jobId}`;
}

export function buildJobMatchScoreMap(
  analyses: Array<{ candidateId: string; jobId: string | null; matchScore: number }>
) {
  const scores = new Map<JobMatchScoreKey, number>();

  for (const analysis of analyses) {
    if (!analysis.jobId) continue;
    scores.set(
      jobMatchScoreKey(analysis.candidateId, analysis.jobId),
      analysis.matchScore
    );
  }

  return scores;
}

export function buildJobMatchAnalysisMap(
  analyses: Array<{
    candidateId: string;
    jobId: string | null;
    matchScore: number;
    recommendation: string;
  }>
) {
  const entries = new Map<JobMatchScoreKey, JobMatchAnalysisEntry>();

  for (const analysis of analyses) {
    if (!analysis.jobId) continue;
    entries.set(jobMatchScoreKey(analysis.candidateId, analysis.jobId), {
      matchScore: analysis.matchScore,
      recommendation: analysis.recommendation,
    });
  }

  return entries;
}

export function getJobMatchScore(
  scores: Map<JobMatchScoreKey, number>,
  candidateId: string,
  jobId: string
) {
  return scores.get(jobMatchScoreKey(candidateId, jobId)) ?? null;
}

export function getJobMatchAnalysis(
  analyses: Map<JobMatchScoreKey, JobMatchAnalysisEntry>,
  candidateId: string,
  jobId: string
) {
  return analyses.get(jobMatchScoreKey(candidateId, jobId)) ?? null;
}

export type CandidateListApplication = {
  id: string;
  jobId: string;
  job: { title: string };
};

export type CandidateListMatchSummary = {
  activeApplicationCount: number;
  analysedApplicationCount: number;
  hasAnalysedApplications: boolean;
  singleApplicationMatch?: {
    jobTitle: string;
    matchScore: number;
    recommendation: string;
  };
};

export function buildCandidateListMatchSummary(
  applications: CandidateListApplication[],
  analyses: Map<JobMatchScoreKey, JobMatchAnalysisEntry>,
  candidateId: string
): CandidateListMatchSummary {
  const activeApplicationCount = applications.length;
  const matches = applications
    .map((application) => {
      const analysis = getJobMatchAnalysis(analyses, candidateId, application.jobId);
      if (!analysis) return null;

      return {
        jobTitle: application.job.title,
        matchScore: analysis.matchScore,
        recommendation: analysis.recommendation,
      };
    })
    .filter(
      (
        entry
      ): entry is { jobTitle: string; matchScore: number; recommendation: string } =>
        entry != null
    );

  const summary: CandidateListMatchSummary = {
    activeApplicationCount,
    analysedApplicationCount: matches.length,
    hasAnalysedApplications: matches.length > 0,
  };

  if (activeApplicationCount === 1 && matches.length === 1) {
    summary.singleApplicationMatch = matches[0];
  }

  return summary;
}

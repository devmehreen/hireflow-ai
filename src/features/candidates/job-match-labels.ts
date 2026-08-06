import type { JobMatchRecommendation } from "@/lib/validations/job-match";

export const JOB_MATCH_LEVEL_LABELS: Record<JobMatchRecommendation, string> = {
  strong_match: "Strong match",
  good_match: "Good match",
  partial_match: "Moderate match",
  weak_match: "Weak match",
};

export function formatJobMatchLevel(recommendation: string | null | undefined) {
  if (!recommendation) return null;
  return (
    JOB_MATCH_LEVEL_LABELS[recommendation as JobMatchRecommendation] ??
    recommendation.replace(/_/g, " ")
  );
}

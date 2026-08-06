import type { ComparisonCandidateProfile } from "@/features/comparisons/comparison-utils";
import type { CandidateComparisonResult } from "@/lib/validations/candidate-comparison";

export const MATCH_LEVEL_LABELS: Record<string, string> = {
  strong_match: "Strong Match",
  good_match: "Good Match",
  partial_match: "Moderate Match",
  weak_match: "Weak Match",
};

export const SUMMARY_EMPTY_MESSAGES = {
  highestMatchScore:
    "Run AI job-match analysis for the selected candidates to compare match scores.",
  strongestTechnicalFit:
    "Analyse candidates against this job to identify the strongest technical fit.",
  strongestExperienceFit:
    "AI analysis will compare each candidate's experience against this role.",
  mostSignificantGaps:
    "Run AI analysis to identify the biggest skill gaps.",
  requiresFurtherReview:
    "Candidates without AI analysis will appear here for review.",
  requiresFurtherReviewComplete:
    "All selected candidates have sufficient AI analysis for this comparison.",
} as const;

export function allCandidatesHaveJobMatch(
  candidates: ComparisonCandidateProfile[]
): boolean {
  return (
    candidates.length > 0 &&
    candidates.every((candidate) => candidate.jobMatch != null)
  );
}

export function serializeComparisonCell(
  key: string,
  value: string | string[] | null
): string {
  return Array.isArray(value) ? value.join("|") : value ?? "";
}

export function isComparisonCellDifferent(
  values: Array<string | string[] | null>,
  index: number
): boolean {
  const serialized = values.map((value) => serializeComparisonCell("", value));
  const current = serialized[index];
  return serialized.some((value, i) => i !== index && value !== current);
}

export interface JobMatchRecommendationView {
  recommendedCandidate: ComparisonCandidateProfile;
  reasoning: string[];
  keyStrengths: string[];
  biggestConcern: string;
  confidence: "high" | "medium" | "low";
  source: "ai-comparison" | "job-match";
}

export function buildJobMatchRecommendationView(
  candidates: ComparisonCandidateProfile[],
  aiComparison: CandidateComparisonResult | null
): JobMatchRecommendationView | null {
  if (!allCandidatesHaveJobMatch(candidates)) return null;

  const byScore = [...candidates].sort(
    (a, b) => (b.jobMatch?.matchScore ?? 0) - (a.jobMatch?.matchScore ?? 0)
  );

  const recommendedFromAi = aiComparison?.recommendedCandidateId
    ? candidates.find(
        (candidate) =>
          candidate.candidateId === aiComparison.recommendedCandidateId
      )
    : null;

  const recommended = recommendedFromAi ?? byScore[0];
  if (!recommended?.jobMatch) return null;

  const reasoning = aiComparison
    ? [
        aiComparison.recommendation,
        ...aiComparison.ranking
          .filter((entry) => entry.candidateId === recommended.candidateId)
          .map((entry) => entry.reason),
        ...aiComparison.keyTradeOffs.slice(0, 2),
      ]
        .filter(Boolean)
        .slice(0, 4)
    : recommended.jobMatch.summary
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean)
        .slice(0, 4);

  const keyStrengths = recommended.jobMatch.strengths.slice(0, 4);
  const biggestConcern =
    recommended.jobMatch.gaps[0] ??
    recommended.jobMatch.missingSkills[0] ??
    "No significant concerns identified in the available analysis.";

  return {
    recommendedCandidate: recommended,
    reasoning,
    keyStrengths,
    biggestConcern,
    confidence: aiComparison?.confidence ?? recommended.jobMatch.confidence,
    source: aiComparison ? "ai-comparison" : "job-match",
  };
}

export function getMatchLevelVariant(
  recommendation: string
): "success" | "warning" | "destructive" | "secondary" {
  if (recommendation === "strong_match" || recommendation === "good_match") {
    return "success";
  }
  if (recommendation === "partial_match") return "warning";
  if (recommendation === "weak_match") return "destructive";
  return "secondary";
}

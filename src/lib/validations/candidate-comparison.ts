import { z } from "zod";
import { jobMatchConfidenceSchema } from "@/lib/validations/job-match";

export const COMPARISON_MIN_CANDIDATES = 2;
export const COMPARISON_MAX_CANDIDATES = 4;

export const comparisonCandidateIdsSchema = z
  .array(z.string().min(1))
  .min(COMPARISON_MIN_CANDIDATES, "Select at least 2 candidates to compare")
  .max(COMPARISON_MAX_CANDIDATES, "You can compare up to 4 candidates at a time");

export const jobCompareQuerySchema = z.object({
  candidateIds: z
    .string()
    .min(1, "Select candidates to compare")
    .transform((value) =>
      value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    )
    .pipe(comparisonCandidateIdsSchema),
});

export const jobCompareGenerateSchema = z.object({
  candidateIds: comparisonCandidateIdsSchema,
  regenerate: z.boolean().optional().default(false),
});

export const jobCompareAnalyseSchema = z.object({
  candidateIds: comparisonCandidateIdsSchema,
  candidateId: z.string().min(1).optional(),
  regenerate: z.boolean().optional().default(false),
});

export type JobCompareAnalyseInput = z.infer<typeof jobCompareAnalyseSchema>;

export const candidateComparisonRankingSchema = z.object({
  candidateId: z.string().min(1),
  rank: z.number().int().min(1),
  reason: z.string().min(1),
});

export const candidateComparisonInterviewRecommendationSchema = z.object({
  candidateId: z.string().min(1),
  focusAreas: z.array(z.string()).default([]),
});

export const candidateComparisonResultSchema = z.object({
  recommendedCandidateId: z.string().nullable(),
  recommendation: z.string().min(1),
  ranking: z.array(candidateComparisonRankingSchema).min(1),
  keyTradeOffs: z.array(z.string()).default([]),
  interviewRecommendations: z
    .array(candidateComparisonInterviewRecommendationSchema)
    .default([]),
  confidence: jobMatchConfidenceSchema,
});

export type CandidateComparisonResult = z.infer<
  typeof candidateComparisonResultSchema
>;
export type CandidateComparisonRanking = z.infer<
  typeof candidateComparisonRankingSchema
>;

export function parseCandidateComparisonResult(
  parsed: unknown
): CandidateComparisonResult {
  const validated = candidateComparisonResultSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error("INVALID_CANDIDATE_COMPARISON_RESPONSE");
  }
  return validated.data;
}

export function buildCandidateIdsKey(candidateIds: string[]): string {
  return [...candidateIds].sort().join(",");
}

export function normalizeCandidateIds(candidateIds: string[]): string[] {
  return [...candidateIds].sort();
}

export function parseCandidateIdsParam(param: string | null | undefined): string[] {
  if (!param?.trim()) return [];
  return param
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

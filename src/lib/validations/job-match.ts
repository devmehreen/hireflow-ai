import { z } from "zod";

export const jobMatchRecommendationSchema = z.enum([
  "strong_match",
  "good_match",
  "partial_match",
  "weak_match",
]);

export const jobMatchConfidenceSchema = z.enum(["high", "medium", "low"]);

export const scoreBreakdownCategorySchema = z.object({
  score: z.number().int().min(0),
  max: z.number().int().min(1),
});

export const jobMatchScoreBreakdownSchema = z.object({
  skills: scoreBreakdownCategorySchema,
  experience: scoreBreakdownCategorySchema,
  education: scoreBreakdownCategorySchema,
  niceToHave: scoreBreakdownCategorySchema,
  overall: scoreBreakdownCategorySchema,
});

export const jobMatchResultSchema = z.object({
  matchScore: z.number().int().min(0).max(100),
  recommendation: jobMatchRecommendationSchema,
  confidence: jobMatchConfidenceSchema.optional(),
  summary: z.string().min(1),
  strengths: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  matchedSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
  experienceAssessment: z.string().min(1),
  educationAssessment: z.string().min(1),
  interviewFocus: z.array(z.string()).default([]),
  scoreBreakdown: jobMatchScoreBreakdownSchema.optional(),
});

export const jobMatchRequestSchema = z.object({
  jobDescription: z
    .string()
    .trim()
    .min(1, "Job description is required"),
});

export const interviewQuestionItemSchema = z.object({
  question: z.string().min(1),
  strongAnswer: z.string().min(1),
  redFlags: z.array(z.string()).default([]),
});

export const jobMatchInterviewQuestionsSchema = z.object({
  technical: z.array(interviewQuestionItemSchema).length(5),
  behavioural: z.array(interviewQuestionItemSchema).length(3),
  followUp: z.array(z.string()).default([]),
});

export const recruiterEmailTemplateSchema = z.enum([
  "invite",
  "more_info",
  "rejection",
]);

export const recruiterEmailSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

export const recruiterEmailRequestSchema = z.object({
  analysisId: z.string().min(1),
  template: recruiterEmailTemplateSchema,
  regenerate: z.boolean().optional(),
});

export const interviewQuestionsRequestSchema = z.object({
  analysisId: z.string().min(1),
  regenerate: z.boolean().optional(),
});

export type JobMatchRecommendation = z.infer<typeof jobMatchRecommendationSchema>;
export type JobMatchConfidence = z.infer<typeof jobMatchConfidenceSchema>;
export type JobMatchScoreBreakdown = z.infer<typeof jobMatchScoreBreakdownSchema>;
export type JobMatchResult = z.infer<typeof jobMatchResultSchema>;
export type JobMatchRequest = z.infer<typeof jobMatchRequestSchema>;
export type JobMatchInterviewQuestions = z.infer<typeof jobMatchInterviewQuestionsSchema>;
export type RecruiterEmailTemplate = z.infer<typeof recruiterEmailTemplateSchema>;
export type RecruiterEmail = z.infer<typeof recruiterEmailSchema>;

export function parseJobMatchResult(parsed: unknown): JobMatchResult {
  const validated = jobMatchResultSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error("INVALID_JOB_MATCH_RESPONSE");
  }
  return validated.data;
}

export function inferJobMatchConfidence(
  result: Pick<JobMatchResult, "matchScore" | "recommendation" | "confidence">
): JobMatchConfidence {
  if (result.confidence) return result.confidence;
  if (result.matchScore >= 85 && result.recommendation === "strong_match") {
    return "high";
  }
  if (result.matchScore >= 70 && result.recommendation !== "weak_match") {
    return "medium";
  }
  if (result.matchScore >= 50) return "medium";
  return "low";
}

export { getMatchScoreTier } from "@/lib/score-colours";

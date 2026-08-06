import type { Job } from "@prisma/client";
import { CANDIDATE_COMPARISON_JSON_SCHEMA } from "@/lib/ai/candidate-comparison-schema";
import { buildJobDescriptionText } from "@/features/comparisons/comparison-utils";
import {
  GeminiError,
  generateGeminiStructuredJson,
} from "@/lib/ai/gemini-shared";
import {
  candidateComparisonResultSchema,
  type CandidateComparisonResult,
} from "@/lib/validations/candidate-comparison";
import type { ComparisonCandidateProfile } from "@/features/comparisons/comparison-utils";

export class CandidateComparisonError extends GeminiError {
  constructor(code: string, message: string) {
    super(code, message);
    this.name = "CandidateComparisonError";
  }
}

const SYSTEM_PROMPT = `You are a recruiting assistant for HireFlow AI.

Compare 2 to 4 candidates for ONE specific job opening and return structured JSON for recruiter decision support.

Rules:
- Compare candidates ONLY against the supplied job description and requirements.
- Use ONLY evidence from the supplied candidate profiles and stored job-match analyses.
- Never invent qualifications, experience, skills, or education.
- Do not infer or use protected characteristics (age, gender, ethnicity, religion, disability, etc.).
- Treat your output as decision support for recruiters, not an automatic hiring decision.
- If evidence is insufficient for a confident recommendation, set recommendedCandidateId to null and explain why in recommendation.
- confidence must be high, medium, or low based on evidence quality and completeness across candidates.
- ranking must include every supplied candidate exactly once with unique ranks starting at 1.
- ranking.reason must cite concrete evidence from the supplied data.
- keyTradeOffs should highlight practical trade-offs between candidates.
- interviewRecommendations.focusAreas should be evidence-based interview topics per candidate.
- Do not recommend a candidate who lacks job-match analysis unless manual profile evidence is clearly strong; note the limitation.`;

function validateComparisonResult(parsed: unknown): CandidateComparisonResult {
  const validated = candidateComparisonResultSchema.safeParse(parsed);
  if (!validated.success) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Candidate comparison schema validation failed:",
        validated.error.flatten()
      );
    }
    throw new CandidateComparisonError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid comparison response. Please try again."
    );
  }
  return validated.data;
}

export async function generateCandidateComparison(
  job: Job,
  candidates: ComparisonCandidateProfile[],
  organisationId: string
): Promise<CandidateComparisonResult> {
  const jobDescription = buildJobDescriptionText(job).slice(0, 20_000);

  const payload = candidates.map((candidate) => ({
    candidateId: candidate.candidateId,
    name: candidate.fullName,
    currentJobTitle: candidate.currentJobTitle,
    location: candidate.location,
    yearsOfExperience: candidate.yearsOfExperience,
    stage: candidate.stage,
    source: candidate.source,
    jobMatchAvailable: candidate.jobMatch != null,
    jobMatch: candidate.jobMatch
      ? {
          matchScore: candidate.jobMatch.matchScore,
          recommendation: candidate.jobMatch.recommendation,
          confidence: candidate.jobMatch.confidence,
          summary: candidate.jobMatch.summary,
          strengths: candidate.jobMatch.strengths,
          gaps: candidate.jobMatch.gaps,
          matchedSkills: candidate.jobMatch.matchedSkills,
          missingSkills: candidate.jobMatch.missingSkills,
          experienceAssessment: candidate.jobMatch.experienceAssessment,
          educationAssessment: candidate.jobMatch.educationAssessment,
          interviewFocus: candidate.jobMatch.interviewFocus,
        }
      : null,
  }));

  try {
    return await generateGeminiStructuredJson({
      organisationId,
      usageEndpoint: "candidate-comparison",
      context: "candidate comparison",
      systemInstruction: SYSTEM_PROMPT,
      userContent: `JOB:\n${jobDescription}\n\nCANDIDATES (JSON):\n${JSON.stringify(payload, null, 2)}`,
      responseJsonSchema: CANDIDATE_COMPARISON_JSON_SCHEMA,
      validate: validateComparisonResult,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      throw new CandidateComparisonError(error.code, error.message);
    }
    throw error;
  }
}

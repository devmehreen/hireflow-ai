import type { Candidate } from "@prisma/client";
import { JOB_MATCH_JSON_SCHEMA } from "@/lib/ai/job-match-schema";
import { buildCandidateProfilePayload } from "@/lib/ai/job-match-context";
import {
  GeminiError,
  generateGeminiStructuredJson,
} from "@/lib/ai/gemini-shared";
import {
  jobMatchResultSchema,
  type JobMatchResult,
} from "@/lib/validations/job-match";

export class JobMatchAnalysisError extends GeminiError {
  constructor(code: string, message: string) {
    super(code, message);
    this.name = "JobMatchAnalysisError";
  }
}

const SYSTEM_PROMPT = `You are a recruiting assistant for HireFlow AI.

Compare a candidate profile against a supplied job description and return structured JSON for recruiter decision support.

Rules:
- Evaluate ONLY against the supplied job description. Do not assume unstated requirements.
- Use ONLY evidence present in the candidate profile. Never invent experience, skills, education, or certifications.
- Clearly base strengths and gaps on profile evidence. If information is missing, say so rather than guessing.
- Do not infer or comment on protected characteristics (age, gender, ethnicity, religion, disability, etc.).
- Weight relevant experience, required skills, preferred skills, seniority, education, and certifications.
- Penalise genuinely missing essential requirements that are explicit in the job description.
- matchScore is an integer from 0 to 100 for decision support only, not an automatic hiring decision.
- recommendation must be one of: strong_match, good_match, partial_match, weak_match
  - strong_match: 80-100 with most essentials clearly met
  - good_match: 65-79 with strong fit and manageable gaps
  - partial_match: 40-64 with meaningful fit but notable gaps
  - weak_match: 0-39 with limited fit or major missing essentials
- confidence: high, medium, or low — your confidence in the assessment based on evidence quality and completeness
- scoreBreakdown must use these max values: skills 40, experience 35, education 10, niceToHave 15, overall 100
- scoreBreakdown.overall.score MUST equal matchScore
- scoreBreakdown category scores must reflect transparent, evidence-based partial scoring
- Keep summary concise (2-4 sentences).
- Keep lists practical and non-duplicative.
- interviewFocus: 3-5 recruiter-friendly topics to probe in interview based on evidence and gaps.`;

function validateJobMatchResult(parsed: unknown): JobMatchResult {
  const validated = jobMatchResultSchema.safeParse(parsed);
  if (!validated.success) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Job match schema validation failed:",
        validated.error.flatten()
      );
    }
    throw new JobMatchAnalysisError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid response. Please try again."
    );
  }
  return validated.data;
}

export async function analyseJobMatch(
  candidate: Candidate,
  jobDescription: string,
  organisationId: string
): Promise<JobMatchResult> {
  const truncatedJobDescription = jobDescription.trim().slice(0, 20_000);
  const candidateProfile = buildCandidateProfilePayload(candidate);

  try {
    return await generateGeminiStructuredJson({
      organisationId,
      usageEndpoint: "job-match-analysis",
      context: "job match analysis",
      systemInstruction: SYSTEM_PROMPT,
      userContent: `JOB DESCRIPTION:\n${truncatedJobDescription}\n\nCANDIDATE PROFILE (JSON):\n${candidateProfile}`,
      responseJsonSchema: JOB_MATCH_JSON_SCHEMA,
      validate: validateJobMatchResult,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      throw new JobMatchAnalysisError(error.code, error.message);
    }
    throw error;
  }
}

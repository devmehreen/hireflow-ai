import type { Candidate } from "@prisma/client";
import { JOB_MATCH_INTERVIEW_JSON_SCHEMA } from "@/lib/ai/job-match-interview-schema";
import { buildCandidateProfilePayload } from "@/lib/ai/job-match-context";
import {
  GeminiError,
  generateGeminiStructuredJson,
} from "@/lib/ai/gemini-shared";
import { JobMatchAnalysisError } from "@/lib/ai/analyse-job-match";
import {
  jobMatchInterviewQuestionsSchema,
  type JobMatchInterviewQuestions,
  type JobMatchResult,
} from "@/lib/validations/job-match";

const SYSTEM_PROMPT = `You are an expert technical recruiter preparing interview questions for HireFlow AI.

Generate structured interview questions based ONLY on:
- the job description
- the candidate profile
- the existing job match assessment

Rules:
- Do NOT invent candidate experience not present in the profile.
- Tailor questions to identified gaps, strengths, and interview focus areas.
- technical: exactly 5 questions probing role-specific skills and experience
- behavioural: exactly 3 questions probing collaboration, ownership, and situational judgement
- followUp: 3-6 concise follow-up prompts the recruiter can use during the interview
- Each question must include strongAnswer (what good looks like) and redFlags (possible warning signs)
- Keep questions practical and usable by a recruiter in a real interview.`;

function validateInterviewQuestions(parsed: unknown): JobMatchInterviewQuestions {
  const validated = jobMatchInterviewQuestionsSchema.safeParse(parsed);
  if (!validated.success) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Interview questions schema validation failed:",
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

export async function generateJobMatchInterviewQuestions(
  candidate: Candidate,
  jobDescription: string,
  analysis: JobMatchResult,
  organisationId: string
): Promise<JobMatchInterviewQuestions> {
  const candidateProfile = buildCandidateProfilePayload(candidate);

  try {
    return await generateGeminiStructuredJson({
      organisationId,
      usageEndpoint: "job-match-interview-questions",
      context: "job match interview questions",
      systemInstruction: SYSTEM_PROMPT,
      userContent: `JOB DESCRIPTION:\n${jobDescription.slice(0, 20_000)}\n\nCANDIDATE PROFILE (JSON):\n${candidateProfile}\n\nJOB MATCH ASSESSMENT (JSON):\n${JSON.stringify(analysis, null, 2)}`,
      responseJsonSchema: JOB_MATCH_INTERVIEW_JSON_SCHEMA,
      validate: validateInterviewQuestions,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      throw new JobMatchAnalysisError(error.code, error.message);
    }
    throw error;
  }
}

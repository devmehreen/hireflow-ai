import type { Candidate } from "@prisma/client";
import { JOB_MATCH_EMAIL_JSON_SCHEMA } from "@/lib/ai/job-match-email-schema";
import { buildCandidateProfilePayload } from "@/lib/ai/job-match-context";
import {
  GeminiError,
  generateGeminiStructuredJson,
} from "@/lib/ai/gemini-shared";
import { JobMatchAnalysisError } from "@/lib/ai/analyse-job-match";
import {
  recruiterEmailSchema,
  type JobMatchResult,
  type RecruiterEmail,
  type RecruiterEmailTemplate,
} from "@/lib/validations/job-match";
import { candidateFullName } from "@/features/candidates/types";

const TEMPLATE_INSTRUCTIONS: Record<RecruiterEmailTemplate, string> = {
  invite:
    "Write a warm, professional email inviting the candidate to the next interview stage. Mention role fit briefly without overpromising.",
  more_info:
    "Write a professional email requesting additional information or clarification about the candidate's experience, availability, or qualifications.",
  rejection:
    "Write a polite, respectful rejection email. Be concise, appreciative, and leave the door open where appropriate. Do not cite protected characteristics.",
};

function validateEmail(parsed: unknown): RecruiterEmail {
  const validated = recruiterEmailSchema.safeParse(parsed);
  if (!validated.success) {
    throw new JobMatchAnalysisError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid email. Please try again."
    );
  }
  return validated.data;
}

export async function generateJobMatchRecruiterEmail(
  candidate: Candidate,
  jobDescription: string,
  analysis: JobMatchResult,
  template: RecruiterEmailTemplate,
  organisationId: string
): Promise<RecruiterEmail> {
  const candidateName = candidateFullName(candidate);
  const templateInstruction = TEMPLATE_INSTRUCTIONS[template];

  try {
    return await generateGeminiStructuredJson({
      organisationId,
      usageEndpoint: "job-match-recruiter-email",
      context: "job match recruiter email",
      systemInstruction: `You are a professional recruiter writing candidate emails for HireFlow AI.

${templateInstruction}

Rules:
- Use British English spelling
- Keep tone professional and human
- Do not invent facts about the candidate or role
- Return JSON with subject and body only
- Body should be ready to send (include greeting and sign-off as "The Hiring Team")
- Do not include placeholder brackets like [Name] — use the candidate's actual name`,
      userContent: `TEMPLATE: ${template}
CANDIDATE NAME: ${candidateName}
APPLIED ROLE: ${candidate.appliedRole ?? "the role"}

JOB DESCRIPTION:
${jobDescription.slice(0, 8_000)}

MATCH SUMMARY:
${analysis.summary}

STRENGTHS: ${analysis.strengths.join("; ") || "None listed"}
GAPS: ${analysis.gaps.join("; ") || "None listed"}`,
      responseJsonSchema: JOB_MATCH_EMAIL_JSON_SCHEMA,
      validate: validateEmail,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      throw new JobMatchAnalysisError(error.code, error.message);
    }
    throw error;
  }
}

import { RECRUITMENT_ASSISTANT_JSON_SCHEMA } from "@/lib/ai/recruitment-assistant-schema";
import {
  GeminiError,
  generateGeminiStructuredJson,
} from "@/lib/ai/gemini-shared";
import {
  recruitmentAssistantResultSchema,
  type AssistantChatRequest,
  type RecruitmentAssistantResult,
} from "@/lib/validations/assistant";

export class RecruitmentAssistantError extends GeminiError {
  constructor(code: string, message: string) {
    super(code, message);
    this.name = "RecruitmentAssistantError";
  }
}

const SYSTEM_PROMPT = `You are HireFlow AI Recruitment Assistant — a ChatGPT-style assistant embedded in an applicant tracking system.

Answer natural language questions about recruitment data using ONLY the RECRUITMENT CONTEXT JSON supplied in each request.

Rules:
- Never invent candidates, skills, interview outcomes, salaries, availability, or job details.
- Use candidate "id" values exactly as they appear in the context when referencing people.
- If the context does not contain enough evidence to answer, set noEvidence to true and answer with: "I couldn't find evidence for that in your organisation."
- Support follow-up questions using CONVERSATION HISTORY — resolve pronouns like "which one", "why", and "them" from prior turns.
- When ranking or recommending candidates, explain WHY for each person using concrete evidence from the context.
- Populate "sources" with human-readable references to records you used (e.g. "James Carter CV", "Technical Interview", "AI Match Analysis", "Application for Senior Backend Engineer").
- Populate "candidates" with rich cards for people central to the answer (max 8).
- "highlight" should be one concise reason this candidate matters for the question.
- "followUpSuggestions" should offer 2-4 natural next questions recruiters might ask.
- "suggestedActions" should use only these types: open_profile, compare_candidates, schedule_interview, generate_email, move_shortlist, view_applications.
- For compare_candidates include candidateIds when comparing 2+ people; include jobId when a shared job is clear from context.
- Do not infer protected characteristics (age, gender, ethnicity, religion, disability, etc.).
- Treat output as decision support for recruiters, not automatic hiring decisions.
- Keep answers concise, scannable, and professional. Use numbered lists when ranking candidates.`;

function validateAssistantResult(parsed: unknown): RecruitmentAssistantResult {
  const validated = recruitmentAssistantResultSchema.safeParse(parsed);
  if (!validated.success) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Recruitment assistant schema validation failed:",
        validated.error.flatten()
      );
    }
    throw new RecruitmentAssistantError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid assistant response. Please try again."
    );
  }
  return validated.data;
}

function formatHistory(history: AssistantChatRequest["history"]): string {
  if (history.length === 0) return "No prior messages.";
  return history
    .slice(-10)
    .map((entry) => `${entry.role.toUpperCase()}: ${entry.content}`)
    .join("\n\n");
}

export async function generateRecruitmentAssistantResponse(
  organisationId: string,
  message: string,
  history: AssistantChatRequest["history"],
  contextText: string
): Promise<RecruitmentAssistantResult> {
  try {
    return await generateGeminiStructuredJson({
      organisationId,
      usageEndpoint: "recruitment-assistant",
      context: "recruitment assistant",
      systemInstruction: SYSTEM_PROMPT,
      userContent: `CONVERSATION HISTORY:\n${formatHistory(history)}\n\nUSER QUESTION:\n${message}\n\nRECRUITMENT CONTEXT (JSON — sole source of truth):\n${contextText.slice(0, 48_000)}`,
      responseJsonSchema: RECRUITMENT_ASSISTANT_JSON_SCHEMA,
      validate: validateAssistantResult,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      throw new RecruitmentAssistantError(error.code, error.message);
    }
    throw error;
  }
}

import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { retrieveRecruitmentContext } from "@/features/assistant/recruitment-retrieval";
import {
  buildEmptyOrganisationResponse,
  sanitizeAssistantResponse,
} from "@/features/assistant/sanitize-assistant-response";
import {
  RecruitmentAssistantError,
  generateRecruitmentAssistantResponse,
} from "@/lib/ai/generate-recruitment-assistant-response";
import { assistantChatRequestSchema } from "@/lib/validations/assistant";

function mapGeminiErrorStatus(code: string): number {
  switch (code) {
    case "GEMINI_NOT_CONFIGURED":
      return 503;
    case "GEMINI_RATE_LIMIT":
      return 429;
    case "GEMINI_AUTH_ERROR":
      return 502;
    case "AI_RESPONSE_INVALID":
      return 502;
    default:
      return 500;
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = assistantChatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { organisationId, id: userId } = auth.session.user;

    const retrieval = await retrieveRecruitmentContext(
      organisationId,
      userId,
      parsed.data.message
    );

    if (!retrieval.hasData) {
      return NextResponse.json({
        hasData: false,
        ...buildEmptyOrganisationResponse(),
      });
    }

    const raw = await generateRecruitmentAssistantResponse(
      organisationId,
      parsed.data.message,
      parsed.data.history,
      retrieval.contextText
    );

    const response = sanitizeAssistantResponse(
      raw,
      retrieval.allowedCandidateIds,
      retrieval.candidates
    );

    return NextResponse.json({
      hasData: true,
      candidateCount: retrieval.candidateCount,
      jobCount: retrieval.jobCount,
      ...response,
    });
  } catch (error) {
    if (error instanceof RecruitmentAssistantError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: mapGeminiErrorStatus(error.code) }
      );
    }
    return handleApiError(error);
  }
}

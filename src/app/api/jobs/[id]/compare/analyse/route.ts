import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError } from "@/lib/api/errors";
import { JobMatchAnalysisError } from "@/lib/ai/analyse-job-match";
import { comparisonRepository } from "@/features/comparisons/repositories/comparison-repository";
import { jobCompareAnalyseSchema } from "@/lib/validations/candidate-comparison";

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code, message }, message },
    { status }
  );
}

function mapGeminiErrorStatus(code: string): number {
  if (code === "GEMINI_NOT_CONFIGURED" || code === "GEMINI_AUTH_ERROR") {
    return 503;
  }
  if (code === "GEMINI_RATE_LIMIT") {
    return 429;
  }
  if (code === "AI_RESPONSE_INVALID" || code === "GEMINI_REQUEST_FAILED") {
    return 502;
  }
  return 500;
}

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to run job-match analysis."
        : "You must be signed in to run job-match analysis.",
      status
    );
  }

  try {
    const { id: jobId } = await context.params;
    const body = await request.json();
    const parsed = jobCompareAnalyseSchema.safeParse(body);

    if (!parsed.success) {
      const message =
        parsed.error.flatten().fieldErrors.candidateIds?.[0] ??
        "Select between 2 and 4 candidates to compare.";
      return errorResponse("INVALID_CANDIDATE_SELECTION", message, 400);
    }

    const data = await comparisonRepository.ensureJobMatchAnalyses(
      auth.session.user.organisationId,
      jobId,
      parsed.data.candidateIds,
      {
        regenerate: parsed.data.regenerate,
        candidateId: parsed.data.candidateId,
      }
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(
        error.statusCode === 404 ? "NOT_FOUND" : "REQUEST_FAILED",
        error.message,
        error.statusCode
      );
    }

    if (error instanceof JobMatchAnalysisError) {
      return errorResponse(
        error.code,
        error.message,
        mapGeminiErrorStatus(error.code)
      );
    }

    if (process.env.NODE_ENV === "development") {
      console.error(
        "[comparison] analyse failed:",
        error instanceof Error ? error.message : error
      );
    }

    return errorResponse(
      "INTERNAL_ERROR",
      "Something went wrong. Please try again.",
      500
    );
  }
}

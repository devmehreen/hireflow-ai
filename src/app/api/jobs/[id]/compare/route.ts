import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError } from "@/lib/api/errors";
import { CandidateComparisonError } from "@/lib/ai/generate-candidate-comparison";
import { comparisonRepository } from "@/features/comparisons/repositories/comparison-repository";
import {
  jobCompareGenerateSchema,
  jobCompareQuerySchema,
} from "@/lib/validations/candidate-comparison";

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code, message }, message },
    { status }
  );
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("VIEW_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to compare candidates."
        : "You must be signed in to compare candidates.",
      status
    );
  }

  try {
    const { id: jobId } = await context.params;
    const { searchParams } = new URL(request.url);
    const parsed = jobCompareQuerySchema.safeParse({
      candidateIds: searchParams.get("candidateIds") ?? "",
    });

    if (!parsed.success) {
      const message =
        parsed.error.flatten().fieldErrors.candidateIds?.[0] ??
        "Select between 2 and 4 candidates to compare.";
      return errorResponse("INVALID_CANDIDATE_SELECTION", message, 400);
    }

    const data = await comparisonRepository.getComparisonView(
      auth.session.user.organisationId,
      jobId,
      parsed.data.candidateIds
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

    if (process.env.NODE_ENV === "development") {
      console.error(
        "[comparison] GET failed:",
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

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to generate AI comparisons."
        : "You must be signed in to generate AI comparisons.",
      status
    );
  }

  try {
    const { id: jobId } = await context.params;
    const body = await request.json();
    const parsed = jobCompareGenerateSchema.safeParse(body);

    if (!parsed.success) {
      const message =
        parsed.error.flatten().fieldErrors.candidateIds?.[0] ??
        "Select between 2 and 4 candidates to compare.";
      return errorResponse("INVALID_CANDIDATE_SELECTION", message, 400);
    }

    const data = await comparisonRepository.generateAiComparison(
      auth.session.user.organisationId,
      jobId,
      parsed.data.candidateIds,
      auth.session.user.id,
      parsed.data.regenerate
    );

    return NextResponse.json({
      success: true,
      data,
      reused: data.reused,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(
        error.statusCode === 404 ? "NOT_FOUND" : "REQUEST_FAILED",
        error.message,
        error.statusCode
      );
    }

    if (error instanceof CandidateComparisonError) {
      return errorResponse(
        error.code,
        error.message,
        mapGeminiErrorStatus(error.code)
      );
    }

    return errorResponse(
      "INTERNAL_ERROR",
      "Something went wrong. Please try again.",
      500
    );
  }
}

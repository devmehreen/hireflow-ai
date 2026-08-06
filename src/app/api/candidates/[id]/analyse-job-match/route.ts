import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError } from "@/lib/api/errors";
import {
  analyseJobMatch,
  JobMatchAnalysisError,
} from "@/lib/ai/analyse-job-match";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import {
  candidateNotificationName,
  notifyOrganisationActivity,
} from "@/lib/notifications/activity-notifications";
import { fireActivityNotification } from "@/lib/notifications/fire";
import {
  jobMatchInterviewQuestionsSchema,
  jobMatchRequestSchema,
} from "@/lib/validations/job-match";

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code, message } },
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

function serializeJobMatchAnalysis(
  record: Awaited<
    ReturnType<typeof candidateRepository.getLatestJobMatchAnalysis>
  >
) {
  if (!record) return null;

  const interviewQuestions = record.interviewQuestionsJson
    ? jobMatchInterviewQuestionsSchema.safeParse(record.interviewQuestionsJson)
        .data ?? null
    : null;

  return {
    id: record.id,
    jobDescription: record.jobDescription,
    matchScore: record.matchScore,
    recommendation: record.recommendation,
    analysis: record.analysisJson,
    interviewQuestions,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireApiPermission("VIEW_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to view job match analysis."
        : "You must be signed in to view job match analysis.",
      status
    );
  }

  try {
    const { id } = await context.params;
    const latest = await candidateRepository.getLatestJobMatchAnalysis(
      id,
      auth.session.user.organisationId
    );

    if (!latest) {
      return NextResponse.json({ success: true, data: null }, { status: 200 });
    }

    return NextResponse.json(
      { success: true, data: serializeJobMatchAnalysis(latest) },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(
        error.statusCode === 404 ? "CANDIDATE_NOT_FOUND" : "REQUEST_FAILED",
        error.message,
        error.statusCode
      );
    }

    if (process.env.NODE_ENV === "development") {
      console.error(
        "Job match GET error:",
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

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to analyse job matches."
        : "You must be signed in to analyse job matches.",
      status
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = jobMatchRequestSchema.safeParse(body);

    if (!parsed.success) {
      const message =
        parsed.error.flatten().fieldErrors.jobDescription?.[0] ??
        "Job description is required.";
      return errorResponse("EMPTY_JOB_DESCRIPTION", message, 400);
    }

    const candidate = await candidateRepository.findById(
      id,
      auth.session.user.organisationId
    );

    const analysis = await analyseJobMatch(
      candidate,
      parsed.data.jobDescription,
      auth.session.user.organisationId
    );

    const saved = await candidateRepository.saveJobMatchAnalysis(
      id,
      auth.session.user.organisationId,
      parsed.data.jobDescription,
      analysis
    );

    const name = candidateNotificationName(candidate);
    fireActivityNotification(
      notifyOrganisationActivity({
        organisationId: auth.session.user.organisationId,
        actorUserId: auth.session.user.id,
        channel: "SYSTEM",
        category: "job_match",
        title: "Job match analysis completed",
        message: `${analysis.matchScore}% match recorded for ${name}`,
        candidateId: id,
        link: `/candidates/${id}#ai-job-match`,
        extraMetadata: {
          matchScore: analysis.matchScore,
          recommendation: analysis.recommendation,
          analysisId: saved.id,
        },
      })
    );

    return NextResponse.json(
      {
        success: true,
        data: serializeJobMatchAnalysis(saved),
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Invalid request. Please check the job description.",
        400
      );
    }

    if (error instanceof AppError) {
      return errorResponse(
        error.statusCode === 404 ? "CANDIDATE_NOT_FOUND" : "REQUEST_FAILED",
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
        "Job match POST error:",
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

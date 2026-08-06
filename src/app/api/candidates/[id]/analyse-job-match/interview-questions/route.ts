import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError } from "@/lib/api/errors";
import { JobMatchAnalysisError } from "@/lib/ai/analyse-job-match";
import { generateJobMatchInterviewQuestions } from "@/lib/ai/generate-job-match-interview-questions";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import {
  candidateNotificationName,
  notifyOrganisationActivity,
} from "@/lib/notifications/activity-notifications";
import { fireActivityNotification } from "@/lib/notifications/fire";
import {
  interviewQuestionsRequestSchema,
  jobMatchInterviewQuestionsSchema,
  type JobMatchResult,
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
  if (code === "GEMINI_RATE_LIMIT") return 429;
  if (code === "AI_RESPONSE_INVALID" || code === "GEMINI_REQUEST_FAILED") {
    return 502;
  }
  return 500;
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("VIEW_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to view interview questions."
        : "You must be signed in.",
      status
    );
  }

  try {
    const { id } = await context.params;
    const analysisId = new URL(request.url).searchParams.get("analysisId");

    if (!analysisId) {
      return errorResponse("MISSING_ANALYSIS_ID", "Analysis ID is required.", 400);
    }

    const analysis = await candidateRepository.getJobMatchAnalysisById(
      analysisId,
      id,
      auth.session.user.organisationId
    );

    if (!analysis.interviewQuestionsJson) {
      return NextResponse.json({ success: true, data: null }, { status: 200 });
    }

    const parsed = jobMatchInterviewQuestionsSchema.safeParse(
      analysis.interviewQuestionsJson
    );

    if (!parsed.success) {
      return NextResponse.json({ success: true, data: null }, { status: 200 });
    }

    return NextResponse.json({ success: true, data: parsed.data }, { status: 200 });
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(
        error.statusCode === 404 ? "NOT_FOUND" : "REQUEST_FAILED",
        error.message,
        error.statusCode
      );
    }
    return errorResponse("INTERNAL_ERROR", "Something went wrong.", 500);
  }
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      "You do not have permission to generate interview questions.",
      status
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = interviewQuestionsRequestSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Invalid request. Analysis ID is required.",
        400
      );
    }

    const analysisRecord = await candidateRepository.getJobMatchAnalysisById(
      parsed.data.analysisId,
      id,
      auth.session.user.organisationId
    );

    if (!parsed.data.regenerate && analysisRecord.interviewQuestionsJson) {
      const cached = jobMatchInterviewQuestionsSchema.safeParse(
        analysisRecord.interviewQuestionsJson
      );
      if (cached.success) {
        return NextResponse.json({ success: true, data: cached.data }, { status: 200 });
      }
    }

    const candidate = await candidateRepository.findById(
      id,
      auth.session.user.organisationId
    );

    const questions = await generateJobMatchInterviewQuestions(
      candidate,
      analysisRecord.jobDescription,
      analysisRecord.analysisJson as JobMatchResult,
      auth.session.user.organisationId
    );

    await candidateRepository.saveJobMatchInterviewQuestions(
      parsed.data.analysisId,
      id,
      auth.session.user.organisationId,
      questions
    );

    const name = candidateNotificationName(candidate);
    fireActivityNotification(
      notifyOrganisationActivity({
        organisationId: auth.session.user.organisationId,
        actorUserId: auth.session.user.id,
        channel: "SYSTEM",
        category: "interview_questions",
        title: "Interview questions generated",
        message: `AI interview questions are ready for ${name}`,
        candidateId: id,
        link: `/candidates/${id}#ai-job-match`,
        extraMetadata: { analysisId: parsed.data.analysisId },
      })
    );

    return NextResponse.json({ success: true, data: questions }, { status: 200 });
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
    return errorResponse("INTERNAL_ERROR", "Something went wrong.", 500);
  }
}

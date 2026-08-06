import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError } from "@/lib/api/errors";
import { JobMatchAnalysisError } from "@/lib/ai/analyse-job-match";
import { generateJobMatchRecruiterEmail } from "@/lib/ai/generate-job-match-email";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import {
  recruiterEmailRequestSchema,
  recruiterEmailSchema,
  type JobMatchResult,
  type RecruiterEmail,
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

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      "You do not have permission to generate recruiter emails.",
      status
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = recruiterEmailRequestSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Invalid request. Analysis ID and template are required.",
        400
      );
    }

    const analysisRecord = await candidateRepository.getJobMatchAnalysisById(
      parsed.data.analysisId,
      id,
      auth.session.user.organisationId
    );

    const storedEmails =
      (analysisRecord.recruiterEmailsJson as Record<string, unknown> | null) ??
      {};
    const cached = storedEmails[parsed.data.template];

    if (!parsed.data.regenerate && cached) {
      const validated = recruiterEmailSchema.safeParse(cached);
      if (validated.success) {
        return NextResponse.json(
          { success: true, data: validated.data },
          { status: 200 }
        );
      }
    }

    const candidate = await candidateRepository.findById(
      id,
      auth.session.user.organisationId
    );

    const email = await generateJobMatchRecruiterEmail(
      candidate,
      analysisRecord.jobDescription,
      analysisRecord.analysisJson as JobMatchResult,
      parsed.data.template,
      auth.session.user.organisationId
    );

    await candidateRepository.saveJobMatchRecruiterEmail(
      parsed.data.analysisId,
      id,
      auth.session.user.organisationId,
      parsed.data.template,
      email
    );

    return NextResponse.json({ success: true, data: email }, { status: 200 });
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

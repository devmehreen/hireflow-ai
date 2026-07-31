import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { analyseCvText, CvAnalysisError } from "@/lib/ai/analyse-cv";
import {
  DocumentExtractError,
  extractDocumentText,
} from "@/lib/documents/extract-text";
import { validateCvFile } from "@/lib/files/validation";

function errorResponse(
  code: string,
  message: string,
  status: number
) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status }
  );
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("MANAGE_CANDIDATES");
  if (auth.error) {
    const status = auth.error.status ?? 401;
    return errorResponse(
      status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      status === 403
        ? "You do not have permission to analyse CVs."
        : "You must be signed in to analyse CVs.",
      status
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return errorResponse(
        "MISSING_FILE",
        "Please select a CV file to analyse.",
        400
      );
    }

    const validation = validateCvFile({
      size: file.size,
      type: file.type,
      name: file.name,
    });

    if (!validation.valid) {
      const code = file.size > 10 * 1024 * 1024 ? "FILE_TOO_LARGE" : "UNSUPPORTED_FILE_TYPE";
      return errorResponse(code, validation.error ?? "Invalid file.", code === "FILE_TOO_LARGE" ? 413 : 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (buffer.length === 0) {
      return errorResponse("EMPTY_FILE", "The uploaded file is empty.", 400);
    }

    const rawText = await extractDocumentText(buffer, file.type);

    const data = await analyseCvText(rawText, auth.session.user.organisationId);

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    if (error instanceof DocumentExtractError) {
      const status =
        error.code === "CV_EMPTY_TEXT" || error.code === "CV_PARSE_FAILED"
          ? 422
          : error.code === "DOC_PARSE_UNSUPPORTED"
            ? 422
            : 400;
      return errorResponse(error.code, error.message, status);
    }

    if (error instanceof CvAnalysisError) {
      const status =
        error.code === "GEMINI_NOT_CONFIGURED" ||
        error.code === "GEMINI_AUTH_ERROR"
          ? 503
          : error.code === "GEMINI_RATE_LIMIT"
            ? 429
            : error.code === "AI_RESPONSE_INVALID" ||
                error.code === "GEMINI_REQUEST_FAILED"
              ? 502
              : 500;
      return errorResponse(error.code, error.message, status);
    }

    if (process.env.NODE_ENV === "development") {
      console.error(
        "CV analyse route error:",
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

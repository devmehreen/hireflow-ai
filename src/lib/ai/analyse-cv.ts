import { ApiError, GoogleGenAI } from "@google/genai";
import { trackApiUsage } from "@/lib/ai/openai";
import { CV_ANALYSIS_JSON_SCHEMA } from "@/lib/ai/cv-analysis-schema";
import {
  cvAnalysisResultSchema,
  type CvAnalysisResult,
} from "@/lib/validations/cv-analysis";

export class CvAnalysisError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "CvAnalysisError";
  }
}

/** CV analysis models, tried in order when GEMINI_CV_MODEL is not set. */
const CV_ANALYSIS_MODEL_FALLBACKS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
] as const;

export const DEFAULT_CV_ANALYSIS_MODEL = CV_ANALYSIS_MODEL_FALLBACKS[0];

function getCvAnalysisModels(): string[] {
  const override = process.env.GEMINI_CV_MODEL?.trim();
  if (override) return [override];
  return [...CV_ANALYSIS_MODEL_FALLBACKS];
}

const SYSTEM_PROMPT = `You are a CV parser for HireFlow AI, an applicant tracking system.

Extract ONLY information explicitly stated in the CV text.
Rules:
- Use null for missing string fields and [] for missing arrays.
- Never invent facts not present in the CV.
- Do not infer salary expectation — always return null for salaryExpectation.
- Do not invent a candidate source — always return null for source.
- Leave appliedRole null unless the CV explicitly states a role the candidate is applying for.
- Normalise skill names (consistent casing, no duplicates).
- Keep professionalSummary concise and factual (max 500 words).
- yearsOfExperience: return a sensible integer estimate ONLY when supported by dated employment history; otherwise null.
- For currentJobTitle and company, use the most recent/current employment entry when clearly indicated.

Return JSON with exactly these keys:
fullName, email, phone, location, currentJobTitle, company, appliedRole, employmentType, salaryExpectation, yearsOfExperience, source, skills, professionalSummary, education, employmentHistory, certifications, projects, languages

education items: { institution, degree?, field?, startDate?, endDate?, grade? }
employmentHistory items: { company, title, startDate?, endDate?, current?, description?, location? }
projects items: { name, description?, technologies? }`;

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return geminiClient;
}

function parseJsonFromModelText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new CvAnalysisError(
      "AI_RESPONSE_INVALID",
      "AI returned an empty response. Please try again."
    );
  }

  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const jsonStr = fenceMatch ? fenceMatch[1].trim() : trimmed;

  if (!jsonStr) {
    throw new CvAnalysisError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid response. Please try again."
    );
  }

  try {
    return JSON.parse(jsonStr);
  } catch {
    throw new CvAnalysisError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid response. Please try again."
    );
  }
}

function parseGeminiErrorBody(message: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(message) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function extractQuotaMetric(details: unknown): string | undefined {
  if (!Array.isArray(details)) return undefined;

  for (const detail of details) {
    if (!detail || typeof detail !== "object") continue;

    const typed = detail as {
      "@type"?: string;
      violations?: Array<{ quotaMetric?: string }>;
    };

    if (typed["@type"]?.includes("QuotaFailure")) {
      return typed.violations?.[0]?.quotaMetric;
    }
  }

  return undefined;
}

function logGeminiRateLimitError(error: ApiError, model: string): void {
  const body = parseGeminiErrorBody(error.message);
  const nested =
    body?.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : undefined;

  console.error("Gemini CV analysis rate limit (429):", {
    status: error.status,
    message: nested?.message ?? error.message,
    errorDetails: nested?.details ?? nested ?? body,
    quotaMetric: extractQuotaMetric(nested?.details),
    model,
  });
}

function logGeminiModelNotFoundError(error: ApiError, model: string): void {
  const body = parseGeminiErrorBody(error.message);
  const nested =
    body?.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : undefined;

  console.error("Gemini CV analysis model not found (404):", {
    status: error.status,
    message: nested?.message ?? error.message,
    errorDetails: nested?.details ?? nested ?? body,
    quotaMetric: undefined,
    model,
  });
}

function throwMappedGeminiError(error: unknown, model: string): never {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      throw new CvAnalysisError(
        "GEMINI_AUTH_ERROR",
        "AI CV analysis authentication failed. Check that GEMINI_API_KEY is valid and restart the development server."
      );
    }
    if (error.status === 429) {
      logGeminiRateLimitError(error, model);
      throw new CvAnalysisError(
        "GEMINI_RATE_LIMIT",
        "AI analysis rate limit reached. Please wait a moment and try again."
      );
    }
  }

  console.error("Gemini CV analysis failed:", {
    model,
    error: error instanceof Error ? error.message : error,
  });

  throw new CvAnalysisError(
    "GEMINI_REQUEST_FAILED",
    "AI analysis failed. Please try again in a moment."
  );
}

function isRateLimitError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 429;
}

function isModelNotFoundError(error: unknown): error is ApiError {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 404) return true;

  const body = parseGeminiErrorBody(error.message);
  const nested =
    body?.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : undefined;

  return nested?.status === "NOT_FOUND";
}

function shouldTryNextModel(error: unknown): error is ApiError {
  return isRateLimitError(error) || isModelNotFoundError(error);
}

async function generateCvAnalysis(
  model: string,
  truncatedText: string
) {
  return getGeminiClient().models.generateContent({
    model,
    contents: `Extract structured candidate details from this CV:\n\n${truncatedText}`,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.1,
      responseMimeType: "application/json",
      responseJsonSchema: CV_ANALYSIS_JSON_SCHEMA,
    },
  });
}

export async function analyseCvText(
  cvText: string,
  organisationId: string
): Promise<CvAnalysisResult> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new CvAnalysisError(
      "GEMINI_NOT_CONFIGURED",
      "AI CV analysis is not configured. Add GEMINI_API_KEY to .env.local and restart the development server."
    );
  }

  const truncatedText = cvText.slice(0, 120_000);
  const models = getCvAnalysisModels();
  const rateLimitedModels: string[] = [];
  const notFoundModels: string[] = [];

  for (let index = 0; index < models.length; index++) {
    const model = models[index];
    const hasFallback = index < models.length - 1;

    try {
      const response = await generateCvAnalysis(model, truncatedText);

      const content = response.text;
      if (!content?.trim()) {
        throw new CvAnalysisError(
          "GEMINI_REQUEST_FAILED",
          "AI analysis did not return a response. Please try again."
        );
      }

      const parsed = parseJsonFromModelText(content);

      const validated = cvAnalysisResultSchema.safeParse(parsed);
      if (!validated.success) {
        if (process.env.NODE_ENV === "development") {
          console.error(
            "CV analysis schema validation failed:",
            validated.error.flatten()
          );
        }
        throw new CvAnalysisError(
          "AI_RESPONSE_INVALID",
          "AI returned an invalid response. Please try again."
        );
      }

      const tokens = response.usageMetadata?.totalTokenCount ?? 0;
      await trackApiUsage(organisationId, "cv-analysis", tokens);

      return validated.data;
    } catch (error) {
      if (error instanceof CvAnalysisError) throw error;

      if (shouldTryNextModel(error) && hasFallback) {
        if (isRateLimitError(error)) {
          logGeminiRateLimitError(error, model);
          rateLimitedModels.push(model);
        } else {
          logGeminiModelNotFoundError(error, model);
          notFoundModels.push(model);
        }
        continue;
      }

      throwMappedGeminiError(error, model);
    }
  }

  if (rateLimitedModels.length === models.length) {
    console.error("Gemini CV analysis exhausted all models (429):", {
      status: 429,
      message: "All configured CV analysis models returned rate limit errors.",
      errorDetails: { modelsAttempted: rateLimitedModels },
      quotaMetric: undefined,
      model: rateLimitedModels.join(", "),
    });

    throw new CvAnalysisError(
      "GEMINI_RATE_LIMIT",
      "AI analysis rate limit reached. Please wait a moment and try again."
    );
  }

  if (notFoundModels.length === models.length) {
    console.error("Gemini CV analysis exhausted all models (404):", {
      status: 404,
      message: "All configured CV analysis models were not found.",
      errorDetails: { modelsAttempted: notFoundModels },
      quotaMetric: undefined,
      model: notFoundModels.join(", "),
    });

    throw new CvAnalysisError(
      "GEMINI_REQUEST_FAILED",
      "AI analysis model is not available. Please try again later."
    );
  }

  throw new CvAnalysisError(
    "GEMINI_REQUEST_FAILED",
    "AI analysis failed. Please try again in a moment."
  );
}

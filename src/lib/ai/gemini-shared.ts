import { ApiError, GoogleGenAI } from "@google/genai";
import { trackApiUsage } from "@/lib/ai/openai";

export class GeminiError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

/** CV / job-match models, tried in order when GEMINI_CV_MODEL is not set. */
export const GEMINI_MODEL_FALLBACKS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
] as const;

export const DEFAULT_GEMINI_MODEL = GEMINI_MODEL_FALLBACKS[0];

export function getGeminiModels(): string[] {
  const override = process.env.GEMINI_CV_MODEL?.trim();
  if (override) return [override];
  return [...GEMINI_MODEL_FALLBACKS];
}

let geminiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return geminiClient;
}

export function assertGeminiConfigured(): void {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new GeminiError(
      "GEMINI_NOT_CONFIGURED",
      "AI analysis is not configured. Add GEMINI_API_KEY to .env.local and restart the development server."
    );
  }
}

export function parseJsonFromModelText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new GeminiError(
      "AI_RESPONSE_INVALID",
      "AI returned an empty response. Please try again."
    );
  }

  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const jsonStr = fenceMatch ? fenceMatch[1].trim() : trimmed;

  if (!jsonStr) {
    throw new GeminiError(
      "AI_RESPONSE_INVALID",
      "AI returned an invalid response. Please try again."
    );
  }

  try {
    return JSON.parse(jsonStr);
  } catch {
    throw new GeminiError(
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

function logGeminiRateLimitError(error: ApiError, model: string, context: string): void {
  const body = parseGeminiErrorBody(error.message);
  const nested =
    body?.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : undefined;

  console.error(`Gemini ${context} rate limit (429):`, {
    status: error.status,
    message: nested?.message ?? error.message,
    errorDetails: nested?.details ?? nested ?? body,
    quotaMetric: extractQuotaMetric(nested?.details),
    model,
  });
}

function logGeminiModelNotFoundError(error: ApiError, model: string, context: string): void {
  const body = parseGeminiErrorBody(error.message);
  const nested =
    body?.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : undefined;

  console.error(`Gemini ${context} model not found (404):`, {
    status: error.status,
    message: nested?.message ?? error.message,
    errorDetails: nested?.details ?? nested ?? body,
    quotaMetric: undefined,
    model,
  });
}

function throwMappedGeminiError(error: unknown, model: string, context: string): never {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      throw new GeminiError(
        "GEMINI_AUTH_ERROR",
        "AI analysis authentication failed. Check that GEMINI_API_KEY is valid and restart the development server."
      );
    }
    if (error.status === 429) {
      logGeminiRateLimitError(error, model, context);
      throw new GeminiError(
        "GEMINI_RATE_LIMIT",
        "AI analysis rate limit reached. Please wait a moment and try again."
      );
    }
  }

  console.error(`Gemini ${context} failed:`, {
    model,
    error: error instanceof Error ? error.message : error,
  });

  throw new GeminiError(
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

export interface GeminiStructuredRequest<T> {
  organisationId: string;
  usageEndpoint: string;
  context: string;
  systemInstruction: string;
  userContent: string;
  responseJsonSchema: unknown;
  validate: (parsed: unknown) => T;
}

export async function generateGeminiStructuredJson<T>(
  request: GeminiStructuredRequest<T>
): Promise<T> {
  assertGeminiConfigured();

  const models = getGeminiModels();
  const rateLimitedModels: string[] = [];
  const notFoundModels: string[] = [];

  for (let index = 0; index < models.length; index++) {
    const model = models[index];
    const hasFallback = index < models.length - 1;

    try {
      const response = await getGeminiClient().models.generateContent({
        model,
        contents: request.userContent,
        config: {
          systemInstruction: request.systemInstruction,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseJsonSchema: request.responseJsonSchema,
        },
      });

      const content = response.text;
      if (!content?.trim()) {
        throw new GeminiError(
          "GEMINI_REQUEST_FAILED",
          "AI analysis did not return a response. Please try again."
        );
      }

      const parsed = parseJsonFromModelText(content);
      const validated = request.validate(parsed);

      const tokens = response.usageMetadata?.totalTokenCount ?? 0;
      await trackApiUsage(request.organisationId, request.usageEndpoint, tokens);

      return validated;
    } catch (error) {
      if (error instanceof GeminiError) throw error;

      if (shouldTryNextModel(error) && hasFallback) {
        if (isRateLimitError(error)) {
          logGeminiRateLimitError(error, model, request.context);
          rateLimitedModels.push(model);
        } else {
          logGeminiModelNotFoundError(error, model, request.context);
          notFoundModels.push(model);
        }
        continue;
      }

      throwMappedGeminiError(error, model, request.context);
    }
  }

  if (rateLimitedModels.length === models.length) {
    console.error(`Gemini ${request.context} exhausted all models (429):`, {
      status: 429,
      message: "All configured models returned rate limit errors.",
      errorDetails: { modelsAttempted: rateLimitedModels },
      quotaMetric: undefined,
      model: rateLimitedModels.join(", "),
    });

    throw new GeminiError(
      "GEMINI_RATE_LIMIT",
      "AI analysis rate limit reached. Please wait a moment and try again."
    );
  }

  if (notFoundModels.length === models.length) {
    console.error(`Gemini ${request.context} exhausted all models (404):`, {
      status: 404,
      message: "All configured models were not found.",
      errorDetails: { modelsAttempted: notFoundModels },
      quotaMetric: undefined,
      model: notFoundModels.join(", "),
    });

    throw new GeminiError(
      "GEMINI_REQUEST_FAILED",
      "AI analysis model is not available. Please try again later."
    );
  }

  throw new GeminiError(
    "GEMINI_REQUEST_FAILED",
    "AI analysis failed. Please try again in a moment."
  );
}

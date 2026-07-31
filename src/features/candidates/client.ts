import { ApiError } from "@/lib/api/client";
import type { CandidateCreateInput } from "@/lib/validations";
import { buildCandidateFormData } from "@/features/candidates/form-data";

async function parseResponse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      body.error ?? "Request failed. Please try again.",
      res.status,
      body.details
    );
  }

  return body as T;
}

export async function createCandidate(
  data: CandidateCreateInput,
  cvFile?: File
): Promise<{ candidate: { id: string } }> {
  const res = await fetch("/api/candidates", {
    method: "POST",
    body: buildCandidateFormData(data, cvFile),
  });

  return parseResponse(res);
}

export async function updateCandidate(
  id: string,
  data: CandidateCreateInput,
  cvFile?: File
): Promise<void> {
  if (cvFile) {
    const cvForm = new FormData();
    cvForm.append("file", cvFile);
    const cvRes = await fetch(`/api/candidates/${id}/cv`, {
      method: "POST",
      body: cvForm,
    });
    await parseResponse(cvRes);
  }

  const res = await fetch(`/api/candidates/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  await parseResponse(res);
}

export class CvAnalyseError extends Error {
  constructor(
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "CvAnalyseError";
  }
}

export async function analyseCvFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch("/api/candidates/analyse-cv", {
    method: "POST",
    body: formData,
  });

  const body = await res.json().catch(() => ({}));

  if (!body.success) {
    throw new CvAnalyseError(
      body.error?.message ?? "AI analysis failed. Please try again.",
      body.error?.code
    );
  }

  return body.data as import("@/lib/validations/cv-analysis").CvAnalysisResult;
}

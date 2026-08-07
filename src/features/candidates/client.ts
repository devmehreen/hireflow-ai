import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import type { CandidateCreateInput } from "@/lib/validations";
import { buildCandidateFormData } from "@/features/candidates/form-data";

async function parseResponse<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as {
    error?: string | { message?: string };
    message?: string;
    details?: unknown;
  };

  if (!res.ok) {
    throw new ApiError(
      getApiErrorMessage(body),
      res.status,
      body.details
    );
  }

  return body as T;
}

export type CreateCandidateResult = {
  candidate: { id: string };
  application?: { job: { id: string; title: string } } | null;
  warnings?: string[];
};

export async function createCandidate(
  data: CandidateCreateInput,
  cvFile?: File
): Promise<CreateCandidateResult> {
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

export class JobMatchAnalyseError extends Error {
  constructor(
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "JobMatchAnalyseError";
  }
}

export type JobMatchAnalysisRecord = {
  id: string;
  jobDescription: string;
  matchScore: number;
  recommendation: import("@/lib/validations/job-match").JobMatchRecommendation;
  analysis: import("@/lib/validations/job-match").JobMatchResult;
  interviewQuestions: import("@/lib/validations/job-match").JobMatchInterviewQuestions | null;
  createdAt: string;
};

async function parseJobMatchResponse(res: Response) {
  const body = await res.json().catch(() => ({}));

  if (!body.success) {
    throw new JobMatchAnalyseError(
      body.error?.message ?? "Job match analysis failed. Please try again.",
      body.error?.code
    );
  }

  return body.data as JobMatchAnalysisRecord | null;
}

export async function fetchLatestJobMatch(candidateId: string) {
  const res = await fetch(`/api/candidates/${candidateId}/analyse-job-match`);
  return parseJobMatchResponse(res);
}

export async function analyseJobMatch(candidateId: string, jobDescription: string) {
  const res = await fetch(`/api/candidates/${candidateId}/analyse-job-match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobDescription }),
  });

  const data = await parseJobMatchResponse(res);
  if (!data) {
    throw new JobMatchAnalyseError("Job match analysis failed. Please try again.");
  }
  return data;
}

export async function fetchInterviewQuestions(
  candidateId: string,
  analysisId: string
) {
  const res = await fetch(
    `/api/candidates/${candidateId}/analyse-job-match/interview-questions?analysisId=${encodeURIComponent(analysisId)}`
  );
  const body = await res.json().catch(() => ({}));
  if (!body.success) {
    throw new JobMatchAnalyseError(
      body.error?.message ?? "Failed to load interview questions.",
      body.error?.code
    );
  }
  return body.data as import("@/lib/validations/job-match").JobMatchInterviewQuestions | null;
}

export async function generateInterviewQuestions(
  candidateId: string,
  analysisId: string,
  regenerate = false
) {
  const res = await fetch(
    `/api/candidates/${candidateId}/analyse-job-match/interview-questions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysisId, regenerate }),
    }
  );
  const body = await res.json().catch(() => ({}));
  if (!body.success) {
    throw new JobMatchAnalyseError(
      body.error?.message ?? "Failed to generate interview questions.",
      body.error?.code
    );
  }
  return body.data as import("@/lib/validations/job-match").JobMatchInterviewQuestions;
}

export async function generateRecruiterEmail(
  candidateId: string,
  analysisId: string,
  template: import("@/lib/validations/job-match").RecruiterEmailTemplate,
  regenerate = false
) {
  const res = await fetch(
    `/api/candidates/${candidateId}/analyse-job-match/recruiter-email`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysisId, template, regenerate }),
    }
  );
  const body = await res.json().catch(() => ({}));
  if (!body.success) {
    throw new JobMatchAnalyseError(
      body.error?.message ?? "Failed to generate recruiter email.",
      body.error?.code
    );
  }
  return body.data as import("@/lib/validations/job-match").RecruiterEmail;
}

jest.mock("@/lib/api/errors", () => ({
  AppError: class AppError extends Error {
    statusCode: number;
    constructor(message: string, statusCode = 400) {
      super(message);
      this.name = "AppError";
      this.statusCode = statusCode;
    }
  },
}));

jest.mock("@/features/candidates/repositories/candidate-repository", () => ({
  candidateRepository: {
    create: jest.fn(),
    uploadCV: jest.fn(),
    findById: jest.fn(),
  },
}));

jest.mock("@/features/applications/repositories/application-repository", () => ({
  applicationRepository: {
    create: jest.fn(),
  },
}));

import { AppError } from "@/lib/api/errors";
import { applicationRepository } from "@/features/applications/repositories/application-repository";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { createCandidateWithOptions } from "@/features/candidates/create-candidate-service";
import {
  shouldBlockCandidateFormSubmit,
  shouldReleaseCandidateFormSubmitLock,
} from "@/features/candidates/candidate-form-submission";
import { getApiErrorMessage } from "@/lib/api/client";

const baseCandidateData = {
  fullName: "Jane Doe",
  email: "jane@example.com",
  currentStage: "APPLIED" as const,
  skills: [] as string[],
};

describe("createCandidateWithOptions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns the created candidate without warnings on full success", async () => {
    (candidateRepository.create as jest.Mock).mockResolvedValue({
      id: "candidate-1",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
    });

    const result = await createCandidateWithOptions(
      "org-1",
      "user-1",
      baseCandidateData
    );

    expect(result.candidate.id).toBe("candidate-1");
    expect(result.application).toBeNull();
    expect(result.warnings).toEqual([]);
    expect(result.cvAnalysisCompleted).toBe(false);
  });

  it("keeps the candidate when optional CV upload fails", async () => {
    (candidateRepository.create as jest.Mock).mockResolvedValue({
      id: "candidate-1",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
    });
    (candidateRepository.uploadCV as jest.Mock).mockRejectedValue(
      new AppError("Storage upload failed", 502)
    );

    const result = await createCandidateWithOptions(
      "org-1",
      "user-1",
      baseCandidateData,
      {
        buffer: Buffer.from("cv"),
        name: "cv.pdf",
        type: "application/pdf",
        size: 100,
      }
    );

    expect(result.candidate.id).toBe("candidate-1");
    expect(result.warnings).toEqual(["Storage upload failed"]);
    expect(result.cvAnalysisCompleted).toBe(false);
  });

  it("keeps the candidate when optional AI CV parsing fails during upload", async () => {
    (candidateRepository.create as jest.Mock).mockResolvedValue({
      id: "candidate-1",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
    });
    (candidateRepository.uploadCV as jest.Mock).mockRejectedValue(
      new AppError("AI CV parsing failed", 502)
    );

    const result = await createCandidateWithOptions(
      "org-1",
      "user-1",
      baseCandidateData,
      {
        buffer: Buffer.from("cv"),
        name: "cv.pdf",
        type: "application/pdf",
        size: 100,
      },
      true
    );

    expect(result.candidate.id).toBe("candidate-1");
    expect(result.warnings).toEqual(["AI CV parsing failed"]);
    expect(result.cvAnalysisCompleted).toBe(false);
  });

  it("keeps the candidate when optional job linking fails", async () => {
    (candidateRepository.create as jest.Mock).mockResolvedValue({
      id: "candidate-1",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
    });
    (applicationRepository.create as jest.Mock).mockRejectedValue(
      new AppError("This candidate has already applied to this job", 409)
    );

    const result = await createCandidateWithOptions(
      "org-1",
      "user-1",
      { ...baseCandidateData, jobId: "job-1" }
    );

    expect(result.candidate.id).toBe("candidate-1");
    expect(result.application).toBeNull();
    expect(result.warnings).toEqual([
      "This candidate has already applied to this job",
    ]);
  });

  it("propagates genuine candidate creation failures", async () => {
    (candidateRepository.create as jest.Mock).mockRejectedValue(
      new AppError(
        "A candidate with this email already exists in your organisation.",
        409
      )
    );

    await expect(
      createCandidateWithOptions("org-1", "user-1", baseCandidateData)
    ).rejects.toThrow(
      "A candidate with this email already exists in your organisation."
    );

    expect(candidateRepository.uploadCV).not.toHaveBeenCalled();
    expect(applicationRepository.create).not.toHaveBeenCalled();
  });
});

describe("getApiErrorMessage", () => {
  it("uses string error messages from API responses", () => {
    expect(
      getApiErrorMessage({
        error: "A candidate with this email already exists in your organisation.",
      })
    ).toBe("A candidate with this email already exists in your organisation.");
  });

  it("falls back when the API returns an unstructured error body", () => {
    expect(getApiErrorMessage({})).toBe("Request failed. Please try again.");
  });
});

describe("candidate form submit guards", () => {
  it("blocks duplicate submit attempts while locked", () => {
    expect(shouldBlockCandidateFormSubmit(true)).toBe(true);
    expect(shouldBlockCandidateFormSubmit(false)).toBe(false);
  });

  it("keeps the submit lock after success until navigation unmounts the form", () => {
    expect(shouldReleaseCandidateFormSubmitLock(true)).toBe(false);
    expect(shouldReleaseCandidateFormSubmitLock(false)).toBe(true);
  });
});

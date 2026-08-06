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

jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    candidate: {
      findFirst: jest.fn(),
    },
    candidateJobMatchAnalysis: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock("@/lib/ai/openai", () => ({
  naturalLanguageSearch: jest.fn(),
  compareCandidates: jest.fn(),
}));

jest.mock("@/lib/storage/index", () => ({
  uploadFile: jest.fn(),
  validateFile: jest.fn(),
  deleteFile: jest.fn(),
}));

import { prisma } from "@/lib/db/prisma";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { AppError } from "@/lib/api/errors";

describe("candidate job match org access", () => {
  it("throws 404 when another organisation tries to access the candidate", async () => {
    (prisma.candidate.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      candidateRepository.getLatestJobMatchAnalysis("candidate-1", "org-b")
    ).rejects.toBeInstanceOf(AppError);
  });
});

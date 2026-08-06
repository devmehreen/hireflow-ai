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

jest.mock("@/lib/ai/openai", () => ({
  analyzeCandidate: jest.fn(),
  naturalLanguageSearch: jest.fn(),
  compareCandidates: jest.fn(),
}));

jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    candidate: { findFirst: jest.fn(), update: jest.fn() },
    job: { findFirst: jest.fn() },
    application: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findFirst: jest.fn(),
    },
    stageHistory: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { prisma } from "@/lib/db/prisma";
import { applicationRepository } from "@/features/applications/repositories/application-repository";
import { AppError } from "@/lib/api/errors";

describe("applicationRepository.create", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates an application linking an existing candidate to a job", async () => {
    (prisma.candidate.findFirst as jest.Mock).mockResolvedValue({
      id: "candidate-1",
      organisationId: "org-a",
    });
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: "job-1",
      organisationId: "org-a",
      status: "OPEN",
    });
    (prisma.application.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        candidate: { update: jest.fn() },
        application: {
          create: jest.fn().mockResolvedValue({
            id: "app-1",
            candidateId: "candidate-1",
            jobId: "job-1",
            stage: "APPLIED",
          }),
        },
        stageHistory: { create: jest.fn() },
      })
    );

    const application = await applicationRepository.create(
      "org-a",
      {
        candidateId: "candidate-1",
        jobId: "job-1",
        stage: "APPLIED",
      },
      "user-1"
    );

    expect(application.id).toBe("app-1");
  });

  it("prevents duplicate applications for the same candidate and job", async () => {
    (prisma.candidate.findFirst as jest.Mock).mockResolvedValue({ id: "candidate-1" });
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({ id: "job-1", status: "OPEN" });
    (prisma.application.findUnique as jest.Mock).mockResolvedValue({ id: "existing-app" });

    await expect(
      applicationRepository.create("org-a", {
        candidateId: "candidate-1",
        jobId: "job-1",
        stage: "APPLIED",
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("allows the same candidate to apply to different jobs", async () => {
    (prisma.candidate.findFirst as jest.Mock).mockResolvedValue({ id: "candidate-1" });
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({ id: "job-2", status: "OPEN" });
    (prisma.application.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        candidate: { update: jest.fn() },
        application: {
          create: jest.fn().mockResolvedValue({
            id: "app-2",
            candidateId: "candidate-1",
            jobId: "job-2",
          }),
        },
        stageHistory: { create: jest.fn() },
      })
    );

    const application = await applicationRepository.create("org-a", {
      candidateId: "candidate-1",
      jobId: "job-2",
      stage: "APPLIED",
    });

    expect(application.jobId).toBe("job-2");
  });

  it("returns 404 when another organisation's candidate is attached", async () => {
    (prisma.candidate.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({ id: "job-1", status: "OPEN" });

    await expect(
      applicationRepository.create("org-b", {
        candidateId: "candidate-1",
        jobId: "job-1",
        stage: "APPLIED",
      })
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe("applicationRepository.delete", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deletes the application without removing the candidate or job", async () => {
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: "app-1",
      candidateId: "candidate-1",
      jobId: "job-1",
    });
    (prisma.application.delete as jest.Mock).mockResolvedValue({ id: "app-1" });

    await applicationRepository.delete("app-1", "org-a");

    expect(prisma.application.delete).toHaveBeenCalledWith({ where: { id: "app-1" } });
  });
});

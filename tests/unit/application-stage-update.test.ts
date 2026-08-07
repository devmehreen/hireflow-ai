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
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    stageHistory: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { prisma } from "@/lib/db/prisma";
import { applicationRepository } from "@/features/applications/repositories/application-repository";
import { AppError } from "@/lib/api/errors";
import { pipelineStageToCandidateStage } from "@/features/applications/stage-sync";
import {
  getDisplayedCandidateStage,
  resolveCandidateStageUpdateTarget,
} from "@/features/candidates/candidate-stage-update";
import {
  deriveJobStaffingStatus,
  jobStaffingStatusLabel,
} from "@/features/jobs/job-staffing-status";

describe("pipelineStageToCandidateStage", () => {
  it("maps shared pipeline stages directly", () => {
    expect(pipelineStageToCandidateStage("OFFER")).toBe("OFFER");
    expect(pipelineStageToCandidateStage("HIRED")).toBe("HIRED");
  });

  it("maps extended pipeline stages to candidate stages", () => {
    expect(pipelineStageToCandidateStage("SHORTLISTED")).toBe("SCREENING");
    expect(pipelineStageToCandidateStage("FINAL_INTERVIEW")).toBe("INTERVIEW");
  });
});

describe("resolveCandidateStageUpdateTarget", () => {
  it("targets the linked application for single-application candidates", () => {
    expect(
      resolveCandidateStageUpdateTarget({
        id: "candidate-1",
        currentStage: "APPLIED",
        applications: [{ id: "app-1", stage: "SCREENING" }],
      })
    ).toEqual({
      type: "application",
      applicationId: "app-1",
      currentStage: "SCREENING",
    });
  });

  it("does not allow stage updates for talent-pool-only candidates", () => {
    expect(
      resolveCandidateStageUpdateTarget({
        id: "candidate-1",
        currentStage: "APPLIED",
        applications: [],
      })
    ).toEqual({ type: "none" });
  });

  it("shows the application stage for single-application candidates", () => {
    expect(
      getDisplayedCandidateStage({
        id: "candidate-1",
        currentStage: "APPLIED",
        applications: [{ id: "app-1", stage: "SCREENING" }],
      })
    ).toBe("SCREENING");
  });
});

describe("applicationRepository.moveStage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function mockMoveStageTransaction() {
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: "app-1",
      candidateId: "candidate-1",
      organisationId: "org-1",
      stage: "SCREENING",
      status: "ACTIVE",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        application: {
          update: jest.fn().mockResolvedValue({
            id: "app-1",
            stage: "OFFER",
            candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
            job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
          }),
        },
        stageHistory: { create: jest.fn().mockResolvedValue({ id: "history-1" }) },
        candidate: { update: jest.fn().mockResolvedValue({ id: "candidate-1" }) },
      })
    );
  }

  it("updates Screening to Offer on the application and syncs candidate stage", async () => {
    mockMoveStageTransaction();

    const application = await applicationRepository.moveStage(
      "app-1",
      "org-1",
      "OFFER",
      "user-1"
    );

    expect(application.stage).toBe("OFFER");
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("updates Offer to Hired and marks the application as hired", async () => {
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: "app-1",
      candidateId: "candidate-1",
      organisationId: "org-1",
      stage: "OFFER",
      status: "ACTIVE",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    const updateMock = jest.fn().mockResolvedValue({
      id: "app-1",
      stage: "HIRED",
      status: "HIRED",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        application: { update: updateMock },
        stageHistory: { create: jest.fn() },
        candidate: { update: jest.fn() },
      })
    );

    await applicationRepository.moveStage("app-1", "org-1", "HIRED", "user-1");

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stage: "HIRED",
          status: "HIRED",
        }),
      })
    );
  });

  it("updates Offer to Rejected and clears hired timestamps", async () => {
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: "app-1",
      candidateId: "candidate-1",
      organisationId: "org-1",
      stage: "OFFER",
      status: "ACTIVE",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    const updateMock = jest.fn().mockResolvedValue({
      id: "app-1",
      stage: "REJECTED",
      status: "REJECTED",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        application: { update: updateMock },
        stageHistory: { create: jest.fn() },
        candidate: { update: jest.fn() },
      })
    );

    await applicationRepository.moveStage("app-1", "org-1", "REJECTED", "user-1");

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stage: "REJECTED",
          status: "REJECTED",
          hiredAt: null,
        }),
      })
    );
  });

  it("rejects no-op stage changes", async () => {
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: "app-1",
      candidateId: "candidate-1",
      organisationId: "org-1",
      stage: "OFFER",
      status: "ACTIVE",
      candidate: { id: "candidate-1", firstName: "James", lastName: "Carter" },
      job: { id: "job-1", title: "Senior Software Engineer", createdById: "user-1" },
    });

    await expect(
      applicationRepository.moveStage("app-1", "org-1", "OFFER", "user-1")
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe("deriveJobStaffingStatus", () => {
  it("returns Open when no offer or hire exists", () => {
    expect(
      deriveJobStaffingStatus([
        { stage: "SCREENING", status: "ACTIVE" },
        { stage: "INTERVIEW", status: "ACTIVE" },
      ])
    ).toBe("OPEN");
  });

  it("returns Offer pending when at least one application is in Offer", () => {
    expect(
      deriveJobStaffingStatus([
        { stage: "SCREENING", status: "ACTIVE" },
        { stage: "OFFER", status: "ACTIVE" },
      ])
    ).toBe("OFFER_PENDING");
  });

  it("returns Filled when at least one application is Hired", () => {
    expect(
      deriveJobStaffingStatus([
        { stage: "OFFER", status: "ACTIVE" },
        { stage: "HIRED", status: "HIRED" },
      ])
    ).toBe("FILLED");
  });

  it("returns Open again when the hired candidate moves out of Hired", () => {
    expect(
      deriveJobStaffingStatus([
        { stage: "REJECTED", status: "REJECTED" },
        { stage: "SCREENING", status: "ACTIVE" },
      ])
    ).toBe("OPEN");
  });

  it("returns Open again when the only offer moves back to Screening", () => {
    expect(
      deriveJobStaffingStatus([{ stage: "SCREENING", status: "ACTIVE" }])
    ).toBe("OPEN");
    expect(jobStaffingStatusLabel("OPEN")).toBe("Open");
  });
});

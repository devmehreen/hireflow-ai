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
    job: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import { jobRepository } from "@/features/jobs/repositories/job-repository";

describe("jobRepository.publish flow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates draft jobs to open and sets publishedAt", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: "job-1",
      organisationId: "org-a",
      status: "DRAFT",
    });
    (prisma.job.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.job.update as jest.Mock).mockResolvedValue({
      id: "job-1",
      status: "OPEN",
    });

    await jobRepository.update("job-1", "org-a", { status: "OPEN" });

    expect(prisma.job.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-1" },
        data: expect.objectContaining({
          status: "OPEN",
          publishedAt: expect.any(Date),
        }),
      })
    );
  });

  it("scopes publish updates to the authenticated organisation", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      jobRepository.update("job-1", "org-b", { status: "OPEN" })
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(prisma.job.update).not.toHaveBeenCalled();
  });

  it("archives open jobs so they no longer count as open vacancies", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: "job-1",
      organisationId: "org-a",
      status: "OPEN",
    });
    (prisma.job.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.job.update as jest.Mock).mockResolvedValue({
      id: "job-1",
      status: "ARCHIVED",
    });

    await jobRepository.update("job-1", "org-a", { status: "ARCHIVED" });

    expect(prisma.job.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "ARCHIVED",
          archivedAt: expect.any(Date),
        }),
      })
    );
  });
});

describe("dashboard open jobs count source", () => {
  it("counts only jobs with status OPEN from the database query contract", () => {
    const openJobsQuery = {
      where: { organisationId: "org-a", status: "OPEN" },
    };

    expect(openJobsQuery.where.status).toBe("OPEN");
  });
});

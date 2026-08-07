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
      delete: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import { jobRepository } from "@/features/jobs/repositories/job-repository";
import { AppError } from "@/lib/api/errors";

describe("jobRepository.delete", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deletes a job belonging to the user's organisation", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: "job-1",
      organisationId: "org-a",
    });
    (prisma.job.delete as jest.Mock).mockResolvedValue({ id: "job-1" });

    await jobRepository.delete("job-1", "org-a");

    expect(prisma.job.findFirst).toHaveBeenCalledWith({
      where: { id: "job-1", organisationId: "org-a" },
      include: {
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        applications: {
          select: { stage: true, status: true },
        },
        _count: { select: { applications: true } },
      },
    });
    expect(prisma.job.delete).toHaveBeenCalledWith({ where: { id: "job-1" } });
  });

  it("returns 404 when another organisation tries to delete the job", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(jobRepository.delete("job-1", "org-b")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(prisma.job.delete).not.toHaveBeenCalled();
  });

  it("returns 404 when the job no longer exists", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      jobRepository.delete("missing-job", "org-a")
    ).rejects.toBeInstanceOf(AppError);
  });
});

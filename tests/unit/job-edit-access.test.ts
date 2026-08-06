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
import { AppError } from "@/lib/api/errors";

describe("jobRepository.update", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("preserves untouched fields when updating only the title", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: "job-1",
      organisationId: "org-a",
      title: "Senior Software Engineer",
    });
    (prisma.job.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.job.update as jest.Mock).mockResolvedValue({ id: "job-1" });

    await jobRepository.update("job-1", "org-a", {
      title: "Staff Software Engineer",
    });

    expect(prisma.job.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-1" },
        data: expect.objectContaining({
          title: "Staff Software Engineer",
        }),
      })
    );

    const updateData = (prisma.job.update as jest.Mock).mock.calls[0][0].data;
    expect(updateData.description).toBeUndefined();
    expect(updateData.salaryMin).toBeUndefined();
    expect(updateData.requiredSkills).toBeUndefined();
  });

  it("returns 404 when another organisation tries to edit the job", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      jobRepository.update("job-1", "org-b", { title: "Updated title" })
    ).rejects.toBeInstanceOf(AppError);

    expect(prisma.job.update).not.toHaveBeenCalled();
  });
});

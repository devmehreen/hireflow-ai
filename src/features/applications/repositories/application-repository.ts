import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { pipelineStageToCandidateStage } from "@/features/applications/stage-sync";
import { analyzeCandidate } from "@/lib/ai/openai";
import type { ParsedCV } from "@/lib/documents/parser";
import type {
  ApplicationStatus,
  PipelineStage,
  Prisma,
} from "@prisma/client";
import { assertJobLinkable } from "@/features/applications/linkable-job";
import type { ApplicationCreateInput } from "@/lib/validations";

export interface ApplicationListFilters {
  jobId?: string;
  stage?: PipelineStage;
  status?: ApplicationStatus;
  page?: number;
  limit?: number;
}

export type ApplicationListItem = Awaited<
  ReturnType<ApplicationRepository["list"]>
>["applications"][number];

export class ApplicationRepository {
  async list(organisationId: string, filters: ApplicationListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ApplicationWhereInput = {
      organisationId,
      ...(filters.jobId && { jobId: filters.jobId }),
      ...(filters.stage && { stage: filters.stage }),
      ...(filters.status && { status: filters.status }),
    };

    const [rawApplications, total] = await Promise.all([
      prisma.application.findMany({
        where,
        skip,
        take: limit,
        orderBy: filters.jobId
          ? [{ appliedAt: "desc" }]
          : [{ aiScore: "desc" }, { appliedAt: "desc" }],
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              skills: true,
              currentJobTitle: true,
              source: true,
            },
          },
          job: {
            select: { id: true, title: true, status: true },
          },
        },
      }),
      prisma.application.count({ where }),
    ]);

    let applications: Array<
      (typeof rawApplications)[number] & { jobMatchScore?: number | null }
    > = rawApplications;

    if (filters.jobId && rawApplications.length > 0) {
      const candidateIds = rawApplications.map(
        (application) => application.candidateId
      );
      const jobMatchAnalyses = await prisma.candidateJobMatchAnalysis.findMany({
        where: {
          organisationId,
          jobId: filters.jobId,
          candidateId: { in: candidateIds },
        },
        select: {
          candidateId: true,
          matchScore: true,
        },
      });

      const scoreByCandidateId = new Map(
        jobMatchAnalyses.map((analysis) => [
          analysis.candidateId,
          analysis.matchScore,
        ])
      );

      applications = rawApplications
        .map((application) => ({
          ...application,
          jobMatchScore: scoreByCandidateId.get(application.candidateId) ?? null,
        }))
        .sort((left, right) => {
          const leftScore = left.jobMatchScore ?? -1;
          const rightScore = right.jobMatchScore ?? -1;
          if (leftScore !== rightScore) {
            return rightScore - leftScore;
          }
          return right.appliedAt.getTime() - left.appliedAt.getTime();
        });
    }

    return {
      applications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: string, organisationId: string) {
    const application = await prisma.application.findFirst({
      where: { id, organisationId },
      include: {
        candidate: true,
        job: true,
        stageHistory: { orderBy: { changedAt: "desc" } },
        interviews: { orderBy: { scheduledAt: "asc" } },
      },
    });

    if (!application) {
      throw new AppError("Application not found", 404);
    }

    return application;
  }

  async create(
    organisationId: string,
    data: ApplicationCreateInput,
    changedBy?: string
  ) {
    const [candidate, job] = await Promise.all([
      prisma.candidate.findFirst({
        where: { id: data.candidateId, organisationId },
      }),
      prisma.job.findFirst({
        where: { id: data.jobId, organisationId },
      }),
    ]);

    if (!candidate) {
      throw new AppError("Candidate not found", 404);
    }

    if (!job) {
      throw new AppError("Job not found", 404);
    }

    assertJobLinkable(job.status);

    const existing = await prisma.application.findUnique({
      where: {
        candidateId_jobId: {
          candidateId: data.candidateId,
          jobId: data.jobId,
        },
      },
    });

    if (existing) {
      throw new AppError("This candidate has already applied to this job", 409);
    }

    const stage = data.stage ?? "APPLIED";

    return prisma.$transaction(async (tx) => {
      if (data.source) {
        await tx.candidate.update({
          where: { id: data.candidateId },
          data: { source: data.source },
        });
      }

      const application = await tx.application.create({
        data: {
          candidateId: data.candidateId,
          jobId: data.jobId,
          organisationId,
          stage,
        },
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              currentJobTitle: true,
              source: true,
            },
          },
          job: {
            select: { id: true, title: true, status: true },
          },
        },
      });

      await tx.stageHistory.create({
        data: {
          applicationId: application.id,
          fromStage: null,
          toStage: stage,
          changedBy,
        },
      });

      return application;
    });
  }

  async delete(id: string, organisationId: string) {
    await this.findById(id, organisationId);
    await prisma.application.delete({ where: { id } });
  }

  async moveStage(
    id: string,
    organisationId: string,
    toStage: PipelineStage,
    changedBy: string,
    note?: string
  ) {
    const application = await this.findById(id, organisationId);
    const fromStage = application.stage;

    if (fromStage === toStage) {
      throw new AppError("Application is already in this stage", 400);
    }

    const now = new Date();
    const statusUpdate: Prisma.ApplicationUpdateInput = {
      stage: toStage,
      stageChangedAt: now,
    };

    if (toStage === "HIRED") {
      statusUpdate.status = "HIRED";
      statusUpdate.hiredAt = now;
      statusUpdate.rejectedAt = null;
    } else if (toStage === "REJECTED") {
      statusUpdate.status = "REJECTED";
      statusUpdate.rejectedAt = now;
      statusUpdate.hiredAt = null;
    } else if (
      fromStage === "HIRED" ||
      fromStage === "REJECTED" ||
      application.status === "HIRED" ||
      application.status === "REJECTED"
    ) {
      statusUpdate.status = "ACTIVE";
      statusUpdate.hiredAt = null;
      statusUpdate.rejectedAt = null;
    }

    const candidateStage = pipelineStageToCandidateStage(toStage);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: statusUpdate,
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true },
          },
          job: { select: { id: true, title: true, createdById: true } },
        },
      });

      await tx.stageHistory.create({
        data: {
          applicationId: id,
          fromStage,
          toStage,
          changedBy,
          note,
        },
      });

      if (candidateStage) {
        await tx.candidate.update({
          where: { id: application.candidateId },
          data: { currentStage: candidateStage },
        });
      }

      return updated;
    });
  }

  async getStageHistory(id: string, organisationId: string) {
    await this.findById(id, organisationId);

    return prisma.stageHistory.findMany({
      where: { applicationId: id },
      orderBy: { changedAt: "desc" },
    });
  }

  async analyze(id: string, organisationId: string) {
    const application = await this.findById(id, organisationId);
    const { candidate, job } = application;

    const analysis = await analyzeCandidate(
      {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        email: candidate.email ?? undefined,
        phone: candidate.phone ?? undefined,
        summary: candidate.summary ?? undefined,
        skills: candidate.skills,
        languages: candidate.languages,
        certifications: candidate.certifications,
        licences: candidate.licences,
        awards: candidate.awards,
        memberships: candidate.memberships,
        employmentHistory:
          candidate.employmentHistory as unknown as ParsedCV["employmentHistory"],
        education: candidate.education as unknown as ParsedCV["education"],
        projects: candidate.projects as unknown as ParsedCV["projects"],
        references: candidate.references as unknown as ParsedCV["references"],
        rawText: "",
      },
      job,
      organisationId
    );

    return prisma.application.update({
      where: { id },
      data: {
        aiScore: analysis.suitabilityScore,
        aiAnalysis: analysis as unknown as Prisma.InputJsonValue,
      },
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true },
        },
        job: { select: { id: true, title: true } },
      },
    });
  }
}

export const applicationRepository = new ApplicationRepository();

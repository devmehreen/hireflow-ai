import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { analyzeCandidate } from "@/lib/ai/openai";
import type { ParsedCV } from "@/lib/documents/parser";
import type {
  ApplicationStatus,
  PipelineStage,
  Prisma,
} from "@prisma/client";

export interface ApplicationListFilters {
  jobId?: string;
  stage?: PipelineStage;
  status?: ApplicationStatus;
  page?: number;
  limit?: number;
}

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

    const [applications, total] = await Promise.all([
      prisma.application.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ aiScore: "desc" }, { appliedAt: "desc" }],
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              skills: true,
            },
          },
          job: {
            select: { id: true, title: true, status: true },
          },
        },
      }),
      prisma.application.count({ where }),
    ]);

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
    } else if (toStage === "REJECTED") {
      statusUpdate.status = "REJECTED";
      statusUpdate.rejectedAt = now;
    }

    const [updated] = await prisma.$transaction([
      prisma.application.update({
        where: { id },
        data: statusUpdate,
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true },
          },
          job: { select: { id: true, title: true } },
        },
      }),
      prisma.stageHistory.create({
        data: {
          applicationId: id,
          fromStage,
          toStage,
          changedBy,
          note,
        },
      }),
    ]);

    return updated;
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

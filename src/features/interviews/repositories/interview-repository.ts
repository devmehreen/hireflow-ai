import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { generateInterviewQuestions } from "@/lib/ai/openai";
import type { ParsedCV } from "@/lib/documents/parser";
import type { InterviewInput } from "@/lib/validations";
import type { InterviewStatus, Prisma } from "@prisma/client";

export interface InterviewListFilters {
  applicationId?: string;
  status?: InterviewStatus;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export class InterviewRepository {
  async list(organisationId: string, filters: InterviewListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InterviewWhereInput = {
      application: { organisationId },
      ...(filters.applicationId && { applicationId: filters.applicationId }),
      ...(filters.status && { status: filters.status }),
      ...(filters.from || filters.to
        ? {
            scheduledAt: {
              ...(filters.from && { gte: filters.from }),
              ...(filters.to && { lte: filters.to }),
            },
          }
        : {}),
    };

    const [interviews, total] = await Promise.all([
      prisma.interview.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: "asc" },
        include: {
          application: {
            include: {
              candidate: {
                select: { id: true, firstName: true, lastName: true },
              },
              job: { select: { id: true, title: true } },
            },
          },
          assignee: {
            select: { id: true, firstName: true, lastName: true },
          },
          createdBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      prisma.interview.count({ where }),
    ]);

    return {
      interviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: string, organisationId: string) {
    const interview = await prisma.interview.findFirst({
      where: {
        id,
        application: { organisationId },
      },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!interview) {
      throw new AppError("Interview not found", 404);
    }

    return interview;
  }

  async create(
    data: InterviewInput,
    organisationId: string,
    createdById: string
  ) {
    const application = await prisma.application.findFirst({
      where: { id: data.applicationId, organisationId },
    });

    if (!application) {
      throw new AppError("Application not found", 404);
    }

    return prisma.interview.create({
      data: {
        applicationId: data.applicationId,
        title: data.title,
        type: data.type,
        scheduledAt: new Date(data.scheduledAt),
        duration: data.duration,
        location: data.location,
        meetingUrl: data.meetingUrl || null,
        assigneeId: data.assigneeId,
        notes: data.notes,
        createdById,
      },
      include: {
        application: {
          include: {
            candidate: {
              select: { id: true, firstName: true, lastName: true },
            },
            job: { select: { id: true, title: true } },
          },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async update(
    id: string,
    organisationId: string,
    data: Partial<InterviewInput> & { status?: InterviewStatus }
  ) {
    await this.findById(id, organisationId);

    return prisma.interview.update({
      where: { id },
      data: {
        ...data,
        scheduledAt: data.scheduledAt
          ? new Date(data.scheduledAt)
          : undefined,
        meetingUrl:
          data.meetingUrl === "" ? null : data.meetingUrl ?? undefined,
      },
      include: {
        application: {
          include: {
            candidate: {
              select: { id: true, firstName: true, lastName: true },
            },
            job: { select: { id: true, title: true } },
          },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async delete(id: string, organisationId: string) {
    await this.findById(id, organisationId);
    await prisma.interview.delete({ where: { id } });
  }

  async generateQuestions(id: string, organisationId: string) {
    const interview = await this.findById(id, organisationId);
    const { candidate, job } = interview.application;

    const questions = await generateInterviewQuestions(
      {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        email: candidate.email ?? undefined,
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

    return prisma.interview.update({
      where: { id },
      data: {
        aiQuestions: questions as unknown as Prisma.InputJsonValue,
      },
    });
  }
}

export const interviewRepository = new InterviewRepository();

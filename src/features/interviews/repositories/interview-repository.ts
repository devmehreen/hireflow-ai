import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { generateInterviewQuestions } from "@/lib/ai/openai";
import type { ParsedCV } from "@/lib/documents/parser";
import type { InterviewCreateInput, InterviewInput } from "@/lib/validations";
import type { InterviewStatus, Prisma } from "@prisma/client";
import {
  ACTIVE_INTERVIEW_STATUSES,
  getLocalDayBounds,
  getLocalMonthRange,
  resolveTimezone,
} from "@/features/interviews/interview-scheduling";
import { appendCancellationNote } from "@/features/interviews/interview-display";
import { dedupeInterviewsById } from "@/lib/interviews/dedupe-interviews";
import { buildInterviewCreateIdempotencyKey } from "@/lib/interviews/idempotency-keys";
import {
  INTERVIEW_CREATE_CALL_SITES,
  logInterviewCreate,
} from "@/lib/interviews/interview-create-log";

const scheduleInterviewInclude = {
  application: {
    include: {
      candidate: {
        select: { id: true, firstName: true, lastName: true },
      },
      job: { select: { id: true, title: true } },
    },
  },
} satisfies Prisma.InterviewInclude;

const createInterviewInclude = {
  application: {
    include: {
      candidate: {
        select: { id: true, firstName: true, lastName: true },
      },
      job: { select: { id: true, title: true, createdById: true } },
    },
  },
  assignee: {
    select: { id: true, firstName: true, lastName: true },
  },
} satisfies Prisma.InterviewInclude;

type CreatedInterview = Prisma.InterviewGetPayload<{
  include: typeof createInterviewInclude;
}>;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export interface InterviewListFilters {
  applicationId?: string;
  status?: InterviewStatus;
  activeOnly?: boolean;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export class InterviewRepository {
  async getOrganisationTimezone(organisationId: string) {
    const organisation = await prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { timezone: true },
    });

    return resolveTimezone(organisation?.timezone);
  }

  async getScheduleSummary(
    organisationId: string,
    options: { now?: Date; upcomingLimit?: number } = {}
  ) {
    const now = options.now ?? new Date();
    const timezone = await this.getOrganisationTimezone(organisationId);
    const { start, end } = getLocalDayBounds(now, timezone);
    const calendarRange = getLocalMonthRange(now, timezone);

    const activeWhere: Prisma.InterviewWhereInput = {
      application: { organisationId },
      status: { in: ACTIVE_INTERVIEW_STATUSES },
    };

    const [interviewsToday, upcomingInterviews] = await Promise.all([
      prisma.interview.count({
        where: {
          ...activeWhere,
          scheduledAt: { gte: start, lte: end },
        },
      }),
      prisma.interview.findMany({
        where: {
          ...activeWhere,
          scheduledAt: { gte: now },
        },
        orderBy: { scheduledAt: "asc" },
        take: options.upcomingLimit ?? 20,
        include: scheduleInterviewInclude,
      }),
    ]);

    return {
      timezone,
      interviewsToday,
      upcomingInterviews: dedupeInterviewsById(upcomingInterviews),
      calendarRange,
    };
  }

  async list(organisationId: string, filters: InterviewListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InterviewWhereInput = {
      application: { organisationId },
      ...(filters.applicationId && { applicationId: filters.applicationId }),
      ...(filters.status && { status: filters.status }),
      ...(filters.activeOnly && {
        status: { in: ACTIVE_INTERVIEW_STATUSES },
      }),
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
              job: { select: { id: true, title: true, createdById: true } },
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
      interviews: dedupeInterviewsById(interviews),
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
    data: InterviewCreateInput,
    organisationId: string,
    createdById: string
  ): Promise<{ interview: CreatedInterview; created: boolean }> {
    const application = await prisma.application.findFirst({
      where: { id: data.applicationId, organisationId },
    });

    if (!application) {
      throw new AppError("Application not found", 404);
    }

    const idempotencyKey = buildInterviewCreateIdempotencyKey(
      organisationId,
      data.requestId
    );

    logInterviewCreate({
      phase: "server-create-attempt",
      callSite: INTERVIEW_CREATE_CALL_SITES.REPOSITORY_CREATE,
      correlationId: data.requestId,
      requestId: data.requestId,
      idempotencyKey,
      applicationId: data.applicationId,
      scheduledAt: data.scheduledAt,
      organisationId,
      userId: createdById,
    });

    const existing = await prisma.interview.findUnique({
      where: { idempotencyKey },
      include: createInterviewInclude,
    });

    if (existing) {
      logInterviewCreate({
        phase: "server-result",
        callSite: INTERVIEW_CREATE_CALL_SITES.REPOSITORY_CREATE,
        correlationId: data.requestId,
        requestId: data.requestId,
        idempotencyKey: existing.idempotencyKey,
        interviewId: existing.id,
        created: false,
        organisationId,
        userId: createdById,
        reason: "existing interview returned by idempotencyKey unique lookup",
      });
      return { interview: existing, created: false };
    }

    const { requestId: _requestId, ...interviewData } = data;

    try {
      const interview = await prisma.interview.create({
        data: {
          ...interviewData,
          applicationId: interviewData.applicationId,
          scheduledAt: new Date(interviewData.scheduledAt),
          meetingUrl: interviewData.meetingUrl || null,
          idempotencyKey,
          createdById,
        },
        include: createInterviewInclude,
      });
      return { interview, created: true };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const duplicate = await prisma.interview.findUnique({
          where: { idempotencyKey },
          include: createInterviewInclude,
        });

        if (duplicate) {
          logInterviewCreate({
            phase: "server-result",
            callSite: INTERVIEW_CREATE_CALL_SITES.REPOSITORY_CREATE,
            correlationId: data.requestId,
            requestId: data.requestId,
            idempotencyKey: duplicate.idempotencyKey,
            interviewId: duplicate.id,
            created: false,
            organisationId,
            userId: createdById,
            reason: "unique constraint race returned existing interview",
          });
          return { interview: duplicate, created: false };
        }
      }

      throw error;
    }
  }

  async update(
    id: string,
    organisationId: string,
    data: Partial<InterviewInput> & {
      status?: InterviewStatus;
      cancellationReason?: string;
    }
  ) {
    const existing = await this.findById(id, organisationId);
    const { cancellationReason, notes: notesUpdate, ...updates } = data;

    let notes = notesUpdate;
    if (updates.status === "CANCELLED") {
      notes = appendCancellationNote(existing.notes, cancellationReason) ?? undefined;
    }

    return prisma.interview.update({
      where: { id },
      data: {
        ...updates,
        notes: notes ?? undefined,
        scheduledAt: updates.scheduledAt
          ? new Date(updates.scheduledAt)
          : undefined,
        meetingUrl:
          updates.meetingUrl === "" ? null : updates.meetingUrl ?? undefined,
        assigneeId:
          updates.assigneeId === "" ? null : updates.assigneeId ?? undefined,
      },
      include: {
        application: {
          include: {
            candidate: {
              select: { id: true, firstName: true, lastName: true },
            },
            job: { select: { id: true, title: true, createdById: true } },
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

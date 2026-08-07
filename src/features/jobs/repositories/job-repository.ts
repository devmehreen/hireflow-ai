import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { slugify } from "@/lib/utils";
import type { JobInput, JobUpdateInput } from "@/lib/validations";
import type { JobStatus, Prisma } from "@prisma/client";
import {
  deriveJobStaffingStatus,
  type JobStaffingStatus,
} from "@/features/jobs/job-staffing-status";

export interface JobListFilters {
  status?: JobStatus;
  department?: string;
  search?: string;
  page?: number;
  limit?: number;
}

async function generateUniqueJobSlug(
  organisationId: string,
  title: string
): Promise<string> {
  const baseSlug = slugify(title);
  let slug = baseSlug;
  let counter = 0;

  while (
    await prisma.job.findUnique({
      where: { organisationId_slug: { organisationId, slug } },
    })
  ) {
    counter++;
    slug = `${baseSlug}-${counter}`;
  }

  return slug;
}

function withStaffingStatus<
  T extends {
    applications?: Array<{ stage: string; status: string }>;
  },
>(job: T): T & { staffingStatus: JobStaffingStatus } {
  return {
    ...job,
    staffingStatus: deriveJobStaffingStatus(job.applications ?? []),
  };
}

export class JobRepository {
  async list(organisationId: string, filters: JobListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      organisationId,
      ...(filters.status && { status: filters.status }),
      ...(filters.department && { department: filters.department }),
      ...(filters.search && {
        OR: [
          { title: { contains: filters.search, mode: "insensitive" } },
          { description: { contains: filters.search, mode: "insensitive" } },
          { department: { contains: filters.search, mode: "insensitive" } },
        ],
      }),
    };

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          applications: {
            select: { stage: true, status: true },
          },
          _count: { select: { applications: true } },
        },
      }),
      prisma.job.count({ where }),
    ]);

    return {
      jobs: jobs.map(withStaffingStatus),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: string, organisationId: string) {
    const job = await prisma.job.findFirst({
      where: { id, organisationId },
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

    if (!job) {
      throw new AppError("Job not found", 404);
    }

    return withStaffingStatus(job);
  }

  async create(
    data: JobInput,
    organisationId: string,
    createdById: string
  ) {
    const slug = await generateUniqueJobSlug(organisationId, data.title);

    return prisma.job.create({
      data: {
        ...data,
        slug,
        closingDate: data.closingDate ? new Date(data.closingDate) : undefined,
        organisationId,
        createdById,
      },
      include: {
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async update(
    id: string,
    organisationId: string,
    data: JobUpdateInput
  ) {
    await this.findById(id, organisationId);

    const cleanedEntries = Object.entries(data).filter(
      ([, value]) => value !== undefined
    );
    const cleaned = Object.fromEntries(cleanedEntries) as JobUpdateInput;

    const { closingDate, ...rest } = cleaned;
    const updateData: Prisma.JobUpdateInput = {
      ...rest,
    };

    if (closingDate !== undefined) {
      updateData.closingDate = closingDate ? new Date(closingDate) : null;
    }

    if (cleaned.title) {
      updateData.slug = await generateUniqueJobSlug(organisationId, cleaned.title);
    }

    if (cleaned.status === "ARCHIVED") {
      updateData.archivedAt = new Date();
    }

    if (cleaned.status === "OPEN") {
      updateData.publishedAt = new Date();
    }

    return prisma.job.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async delete(id: string, organisationId: string) {
    await this.findById(id, organisationId);
    await prisma.job.delete({ where: { id } });
  }

  async duplicate(id: string, organisationId: string, createdById: string) {
    const job = await prisma.job.findFirst({
      where: { id, organisationId },
    });

    if (!job) {
      throw new AppError("Job not found", 404);
    }

    const slug = await generateUniqueJobSlug(
      organisationId,
      `${job.title} Copy`
    );

    return prisma.job.create({
      data: {
        title: `${job.title} (Copy)`,
        slug,
        description: job.description,
        department: job.department,
        industry: job.industry,
        status: "DRAFT",
        employmentType: job.employmentType,
        workArrangement: job.workArrangement,
        location: job.location,
        country: job.country,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        salaryCurrency: job.salaryCurrency,
        salaryPeriod: job.salaryPeriod,
        requiredQualifications: job.requiredQualifications,
        preferredQualifications: job.preferredQualifications,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        experienceMin: job.experienceMin,
        experienceMax: job.experienceMax,
        benefits: job.benefits,
        closingDate: job.closingDate,
        headcount: job.headcount,
        createdById,
        organisationId,
      },
      include: {
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async archive(id: string, organisationId: string) {
    await this.findById(id, organisationId);

    return prisma.job.update({
      where: { id },
      data: {
        status: "ARCHIVED",
        archivedAt: new Date(),
      },
    });
  }
}

export const jobRepository = new JobRepository();

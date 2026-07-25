import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { parseDocument } from "@/lib/documents/parser";
import { naturalLanguageSearch, compareCandidates } from "@/lib/ai/openai";
import { uploadFile, validateFile } from "@/lib/storage/index";
import type { Prisma } from "@prisma/client";

export interface CandidateListFilters {
  search?: string;
  tags?: string[];
  page?: number;
  limit?: number;
}

export interface CreateCandidateInput {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  source?: string;
  tags?: string[];
}

export class CandidateRepository {
  async list(organisationId: string, filters: CandidateListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CandidateWhereInput = {
      organisationId,
      ...(filters.tags?.length && { tags: { hasSome: filters.tags } }),
      ...(filters.search && {
        OR: [
          { firstName: { contains: filters.search, mode: "insensitive" } },
          { lastName: { contains: filters.search, mode: "insensitive" } },
          { email: { contains: filters.search, mode: "insensitive" } },
          { skills: { has: filters.search } },
        ],
      }),
    };

    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { applications: true, documents: true } },
        },
      }),
      prisma.candidate.count({ where }),
    ]);

    return {
      candidates,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: string, organisationId: string) {
    const candidate = await prisma.candidate.findFirst({
      where: { id, organisationId },
      include: {
        documents: { orderBy: { uploadedAt: "desc" } },
        applications: {
          include: {
            job: { select: { id: true, title: true, status: true } },
          },
        },
        notes: {
          include: {
            author: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!candidate) {
      throw new AppError("Candidate not found", 404);
    }

    return candidate;
  }

  async create(organisationId: string, data: CreateCandidateInput) {
    return prisma.candidate.create({
      data: {
        ...data,
        organisationId,
      },
    });
  }

  async update(
    id: string,
    organisationId: string,
    data: Prisma.CandidateUpdateInput
  ) {
    await this.findById(id, organisationId);

    return prisma.candidate.update({
      where: { id },
      data,
    });
  }

  async delete(id: string, organisationId: string) {
    await this.findById(id, organisationId);
    await prisma.candidate.delete({ where: { id } });
  }

  async uploadCV(
    candidateId: string,
    organisationId: string,
    file: { buffer: Buffer; name: string; type: string; size: number }
  ) {
    await this.findById(candidateId, organisationId);

    const validation = validateFile({
      size: file.size,
      type: file.type,
      name: file.name,
    });

    if (!validation.valid) {
      throw new AppError(validation.error ?? "Invalid file", 400);
    }

    const parsed = await parseDocument(file.buffer, file.type);
    const upload = await uploadFile(
      file.buffer,
      file.name,
      file.type,
      "cvs"
    );

    const [document, candidate] = await prisma.$transaction([
      prisma.document.create({
        data: {
          candidateId,
          type: "CV",
          fileName: upload.fileName,
          fileSize: upload.fileSize,
          mimeType: upload.mimeType,
          storageKey: upload.key,
          storageUrl: upload.url,
          extractedText: parsed.rawText,
          parsedData: parsed as unknown as Prisma.InputJsonValue,
        },
      }),
      prisma.candidate.update({
        where: { id: candidateId },
        data: {
          firstName: parsed.firstName ?? undefined,
          lastName: parsed.lastName ?? undefined,
          email: parsed.email,
          phone: parsed.phone,
          address: parsed.address,
          city: parsed.city,
          country: parsed.country,
          linkedIn: parsed.linkedIn,
          summary: parsed.summary,
          skills: parsed.skills,
          languages: parsed.languages,
          certifications: parsed.certifications,
          licences: parsed.licences,
          awards: parsed.awards,
          memberships: parsed.memberships,
          employmentHistory: parsed.employmentHistory as Prisma.InputJsonValue,
          education: parsed.education as Prisma.InputJsonValue,
          projects: parsed.projects as Prisma.InputJsonValue,
          references: parsed.references as Prisma.InputJsonValue,
        },
      }),
    ]);

    return { document, candidate };
  }

  async createWithCV(
    organisationId: string,
    data: CreateCandidateInput,
    file?: { buffer: Buffer; name: string; type: string; size: number }
  ) {
    if (file) {
      const validation = validateFile({
        size: file.size,
        type: file.type,
        name: file.name,
      });

      if (!validation.valid) {
        throw new AppError(validation.error ?? "Invalid file", 400);
      }

      const parsed = await parseDocument(file.buffer, file.type);
      const upload = await uploadFile(
        file.buffer,
        file.name,
        file.type,
        "cvs"
      );

      return prisma.candidate.create({
        data: {
          firstName: data.firstName || parsed.firstName || "Unknown",
          lastName: data.lastName || parsed.lastName || "Candidate",
          email: data.email ?? parsed.email,
          phone: data.phone ?? parsed.phone,
          address: parsed.address,
          city: parsed.city,
          country: parsed.country,
          linkedIn: parsed.linkedIn,
          summary: parsed.summary,
          skills: parsed.skills,
          languages: parsed.languages,
          certifications: parsed.certifications,
          licences: parsed.licences,
          awards: parsed.awards,
          memberships: parsed.memberships,
          employmentHistory: parsed.employmentHistory as Prisma.InputJsonValue,
          education: parsed.education as Prisma.InputJsonValue,
          projects: parsed.projects as Prisma.InputJsonValue,
          references: parsed.references as Prisma.InputJsonValue,
          source: data.source,
          tags: data.tags ?? [],
          organisationId,
          documents: {
            create: {
              type: "CV",
              fileName: upload.fileName,
              fileSize: upload.fileSize,
              mimeType: upload.mimeType,
              storageKey: upload.key,
              storageUrl: upload.url,
              extractedText: parsed.rawText,
              parsedData: parsed as unknown as Prisma.InputJsonValue,
            },
          },
        },
        include: { documents: true },
      });
    }

    return this.create(organisationId, data);
  }

  async search(
    organisationId: string,
    query: string,
    jobId?: string
  ) {
    const where: Prisma.CandidateWhereInput = { organisationId };

    if (jobId) {
      where.applications = { some: { jobId } };
    }

    const candidates = await prisma.candidate.findMany({
      where,
      take: 50,
      orderBy: { updatedAt: "desc" },
    });

    const results = await naturalLanguageSearch(
      query,
      candidates,
      organisationId
    );

    const candidateMap = new Map(candidates.map((c) => [c.id, c]));

    return results
      .filter((r) => candidateMap.has(r.id))
      .map((r) => ({
        ...candidateMap.get(r.id)!,
        relevanceScore: r.relevanceScore,
        reason: r.reason,
      }));
  }

  async compare(
    organisationId: string,
    candidateIds: string[],
    jobId?: string
  ) {
    const candidates = await prisma.candidate.findMany({
      where: { id: { in: candidateIds }, organisationId },
      ...(jobId
        ? {
            include: {
              applications: {
                where: { jobId },
                select: { aiScore: true },
              },
            },
          }
        : {}),
    });

    if (candidates.length !== candidateIds.length) {
      throw new AppError("One or more candidates not found", 404);
    }

    const job = jobId
      ? await prisma.job.findFirst({ where: { id: jobId, organisationId } })
      : null;

    if (jobId && !job) {
      throw new AppError("Job not found", 404);
    }

    const comparisonInput = candidates.map((c) => {
      const applications =
        "applications" in c && Array.isArray(c.applications)
          ? c.applications
          : [];

      return {
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
        skills: c.skills,
        certifications: c.certifications,
        summary: c.summary,
        employmentHistory: c.employmentHistory,
        education: c.education,
        aiScore: applications[0]?.aiScore ?? null,
      };
    });

    const result = await compareCandidates(
      comparisonInput,
      job,
      organisationId
    );

    return {
      ...result,
      candidates: candidates.map((c) => ({
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
      })),
      job: job ? { id: job.id, title: job.title } : null,
    };
  }
}

export const candidateRepository = new CandidateRepository();

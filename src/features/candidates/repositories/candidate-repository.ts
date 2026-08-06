import type { CandidateStage } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { splitFullName } from "@/lib/auth/name";
import { parseDocument } from "@/lib/documents/parser";
import { naturalLanguageSearch, compareCandidates } from "@/lib/ai/openai";
import { uploadFile, validateFile, deleteFile } from "@/lib/storage/index";
import type { CandidateCreateInput } from "@/lib/validations";
import type { JobMatchResult } from "@/lib/validations/job-match";
import type { CandidateListFilters, CandidateStats } from "@/features/candidates/types";
import { CANDIDATE_STAGES } from "@/features/candidates/types";
import {
  buildCandidateListMatchSummary,
  buildJobMatchAnalysisMap,
} from "@/features/candidates/candidate-score-utils";
import { findExactOpenJobForLegacyRole } from "@/features/candidates/legacy-role-linking";
import type { Prisma } from "@prisma/client";

function parseLocation(location?: string) {
  if (!location?.trim()) return { city: undefined, country: undefined };
  const parts = location.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return { city: undefined, country: undefined };
  if (parts.length === 1) return { city: parts[0], country: undefined };
  return { city: parts[0], country: parts.slice(1).join(", ") };
}

function toCandidateData(
  input: CandidateCreateInput,
  organisationId: string,
  createdById?: string
): Prisma.CandidateCreateInput {
  const { firstName, lastName } = splitFullName(input.fullName);
  const { city, country } = parseLocation(input.location);

  return {
    firstName,
    lastName,
    email: input.email,
    phone: input.phone || undefined,
    city,
    country,
    currentJobTitle: input.currentJobTitle || undefined,
    company: input.company || undefined,
    employmentType: input.employmentType || undefined,
    salaryExpectation: input.salaryExpectation || undefined,
    yearsOfExperience: input.yearsOfExperience ?? undefined,
    currentStage: input.currentStage,
    source: input.source || undefined,
    skills: input.skills ?? [],
    summary: input.summary || undefined,
    recruiterNotes: input.recruiterNotes || undefined,
    organisation: { connect: { id: organisationId } },
    ...(createdById && { createdBy: { connect: { id: createdById } } }),
  };
}

function toCandidateUpdateData(
  input: Partial<CandidateCreateInput>
): Prisma.CandidateUpdateInput {
  const data: Prisma.CandidateUpdateInput = {};

  if (input.fullName !== undefined) {
    const { firstName, lastName } = splitFullName(input.fullName);
    data.firstName = firstName;
    data.lastName = lastName;
  }
  if (input.email !== undefined) data.email = input.email;
  if (input.phone !== undefined) data.phone = input.phone || null;
  if (input.location !== undefined) {
    const { city, country } = parseLocation(input.location);
    data.city = city ?? null;
    data.country = country ?? null;
  }
  if (input.currentJobTitle !== undefined) data.currentJobTitle = input.currentJobTitle || null;
  if (input.company !== undefined) data.company = input.company || null;
  if (input.employmentType !== undefined) data.employmentType = input.employmentType || null;
  if (input.salaryExpectation !== undefined) data.salaryExpectation = input.salaryExpectation || null;
  if (input.yearsOfExperience !== undefined) data.yearsOfExperience = input.yearsOfExperience ?? null;
  if (input.currentStage !== undefined) data.currentStage = input.currentStage;
  if (input.source !== undefined) data.source = input.source || null;
  if (input.skills !== undefined) data.skills = input.skills;
  if (input.summary !== undefined) data.summary = input.summary || null;
  if (input.recruiterNotes !== undefined) data.recruiterNotes = input.recruiterNotes || null;

  return data;
}

export class CandidateRepository {
  async list(organisationId: string, filters: CandidateListFilters = {}) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 50;
    const skip = (page - 1) * limit;

    const where: Prisma.CandidateWhereInput = {
      organisationId,
      ...(filters.stage && { currentStage: filters.stage }),
      ...(filters.appliedRole && {
        appliedRole: { contains: filters.appliedRole, mode: "insensitive" },
      }),
      ...(filters.source && { source: filters.source }),
      ...(filters.search && {
        OR: [
          { firstName: { contains: filters.search, mode: "insensitive" } },
          { lastName: { contains: filters.search, mode: "insensitive" } },
          { email: { contains: filters.search, mode: "insensitive" } },
          { currentJobTitle: { contains: filters.search, mode: "insensitive" } },
          { appliedRole: { contains: filters.search, mode: "insensitive" } },
          { city: { contains: filters.search, mode: "insensitive" } },
          { country: { contains: filters.search, mode: "insensitive" } },
          { company: { contains: filters.search, mode: "insensitive" } },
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
          applications: {
            select: {
              id: true,
              jobId: true,
              stage: true,
              job: { select: { title: true } },
            },
          },
        },
      }),
      prisma.candidate.count({ where }),
    ]);

    const candidateIds = candidates.map((candidate) => candidate.id);
    const jobMatchAnalyses =
      candidateIds.length > 0
        ? await prisma.candidateJobMatchAnalysis.findMany({
            where: {
              organisationId,
              candidateId: { in: candidateIds },
              jobId: { not: null },
            },
            select: {
              candidateId: true,
              jobId: true,
              matchScore: true,
              recommendation: true,
            },
          })
        : [];

    const jobMatchAnalysisMap = buildJobMatchAnalysisMap(jobMatchAnalyses);

    const enrichedCandidates = candidates.map((candidate) => ({
      ...candidate,
      applicationMatchSummary: buildCandidateListMatchSummary(
        candidate.applications,
        jobMatchAnalysisMap,
        candidate.id
      ),
    }));

    return {
      candidates: enrichedCandidates,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getStats(organisationId: string): Promise<CandidateStats> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [total, recentlyAdded, stageGroups, sourceGroups, recentCandidates, hiredCount] =
      await Promise.all([
        prisma.candidate.count({ where: { organisationId } }),
        prisma.candidate.count({
          where: { organisationId, createdAt: { gte: thirtyDaysAgo } },
        }),
        prisma.candidate.groupBy({
          by: ["currentStage"],
          where: { organisationId },
          _count: { id: true },
        }),
        prisma.candidate.groupBy({
          by: ["source"],
          where: { organisationId, source: { not: null } },
          _count: { id: true },
        }),
        prisma.candidate.findMany({
          where: { organisationId },
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            _count: { select: { applications: true, documents: true } },
          },
        }),
        prisma.candidate.count({
          where: { organisationId, currentStage: "HIRED" },
        }),
      ]);

    const byStage = CANDIDATE_STAGES.reduce(
      (acc, stage) => {
        acc[stage] = 0;
        return acc;
      },
      {} as Record<CandidateStage, number>
    );

    for (const group of stageGroups) {
      byStage[group.currentStage] = group._count.id;
    }

    return {
      total,
      recentlyAdded,
      byStage,
      bySource: sourceGroups
        .filter((g) => g.source)
        .map((g) => ({ source: g.source as string, count: g._count.id })),
      recentCandidates,
      hiredCount,
    };
  }

  async findById(id: string, organisationId: string) {
    const candidate = await prisma.candidate.findFirst({
      where: { id, organisationId },
      include: {
        documents: { orderBy: { uploadedAt: "desc" } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        applications: {
          include: {
            job: { select: { id: true, title: true, status: true } },
          },
          orderBy: { appliedAt: "desc" },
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

    const jobIds = candidate.applications.map((application) => application.jobId);
    const jobMatchAnalyses =
      jobIds.length > 0
        ? await prisma.candidateJobMatchAnalysis.findMany({
            where: {
              organisationId,
              candidateId: id,
              jobId: { in: jobIds },
            },
            select: {
              jobId: true,
              matchScore: true,
              recommendation: true,
            },
          })
        : [];

    const jobMatchAnalysisMap = buildJobMatchAnalysisMap(
      jobMatchAnalyses.map((analysis) => ({
        candidateId: id,
        jobId: analysis.jobId,
        matchScore: analysis.matchScore,
        recommendation: analysis.recommendation,
      }))
    );

    const legacyJobMatch =
      candidate.applications.length === 0
        ? await findExactOpenJobForLegacyRole(organisationId, candidate.appliedRole)
        : null;

    return {
      ...candidate,
      legacyJobMatch,
      applications: candidate.applications.map((application) => {
        const analysis = jobMatchAnalysisMap.get(`${id}:${application.jobId}`);

        return {
          ...application,
          jobMatchScore: analysis?.matchScore ?? null,
          jobMatchRecommendation: analysis?.recommendation ?? null,
        };
      }),
    };
  }

  async create(
    organisationId: string,
    data: CandidateCreateInput,
    createdById?: string
  ) {
    const normalizedEmail = data.email.toLowerCase();

    const existing = await prisma.candidate.findFirst({
      where: { organisationId, email: normalizedEmail },
    });

    if (existing) {
      throw new AppError(
        "A candidate with this email already exists in your organisation.",
        409
      );
    }

    return prisma.candidate.create({
      data: toCandidateData({ ...data, email: normalizedEmail }, organisationId, createdById),
    });
  }

  async update(
    id: string,
    organisationId: string,
    data: Partial<CandidateCreateInput>
  ) {
    if (data.email) {
      const normalizedEmail = data.email.toLowerCase();
      const duplicate = await prisma.candidate.findFirst({
        where: {
          organisationId,
          email: normalizedEmail,
          NOT: { id },
        },
      });
      if (duplicate) {
        throw new AppError(
          "A candidate with this email already exists in your organisation.",
          409
        );
      }
      data.email = normalizedEmail;
    }

    const result = await prisma.candidate.updateMany({
      where: { id, organisationId },
      data: toCandidateUpdateData(data),
    });

    if (result.count === 0) {
      throw new AppError("Candidate not found", 404);
    }

    return prisma.candidate.findFirstOrThrow({
      where: { id, organisationId },
    });
  }

  async updateStage(
    id: string,
    organisationId: string,
    currentStage: CandidateStage
  ) {
    const result = await prisma.candidate.updateMany({
      where: { id, organisationId },
      data: { currentStage },
    });

    if (result.count === 0) {
      throw new AppError("Candidate not found", 404);
    }

    return prisma.candidate.findFirstOrThrow({
      where: { id, organisationId },
    });
  }

  async delete(id: string, organisationId: string) {
    const candidate = await prisma.candidate.findFirst({
      where: { id, organisationId },
      include: { documents: true },
    });

    if (!candidate) {
      throw new AppError("Candidate not found", 404);
    }

    for (const doc of candidate.documents) {
      await deleteFile(doc.storageKey).catch(() => undefined);
    }

    await prisma.candidate.delete({ where: { id } });
  }

  async uploadCV(
    candidateId: string,
    organisationId: string,
    file: { buffer: Buffer; name: string; type: string; size: number },
    parseWithAi = false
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

    const upload = await uploadFile(
      file.buffer,
      file.name,
      file.type,
      `cvs/${organisationId}/${candidateId}`
    );

    if (parseWithAi) {
      const parsed = await parseDocument(file.buffer, file.type);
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
            summary: parsed.summary,
            skills: parsed.skills.length ? parsed.skills : undefined,
          },
        }),
      ]);
      return { document, candidate };
    }

    const document = await prisma.document.create({
      data: {
        candidateId,
        type: "CV",
        fileName: upload.fileName,
        fileSize: upload.fileSize,
        mimeType: upload.mimeType,
        storageKey: upload.key,
        storageUrl: upload.url,
      },
    });

    return { document };
  }

  async createWithCV(
    organisationId: string,
    data: CandidateCreateInput,
    file?: { buffer: Buffer; name: string; type: string; size: number },
    createdById?: string,
    parseWithAi = true
  ) {
    const candidate = await this.create(organisationId, data, createdById);

    if (file) {
      await this.uploadCV(candidate.id, organisationId, file, parseWithAi);
      return this.findById(candidate.id, organisationId);
    }

    return candidate;
  }

  async search(organisationId: string, query: string, jobId?: string) {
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

  async saveJobMatchAnalysis(
    candidateId: string,
    organisationId: string,
    jobDescription: string,
    analysis: JobMatchResult,
    options?: {
      jobId?: string;
      applicationId?: string;
    }
  ) {
    await this.findById(candidateId, organisationId);

    if (options?.jobId) {
      return this.saveJobMatchAnalysisForJob(
        candidateId,
        organisationId,
        options.jobId,
        options.applicationId ?? null,
        jobDescription,
        analysis
      );
    }

    return prisma.candidateJobMatchAnalysis.create({
      data: {
        candidateId,
        organisationId,
        jobDescription,
        matchScore: analysis.matchScore,
        recommendation: analysis.recommendation,
        analysisJson: analysis as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async getJobMatchAnalysisForJob(
    candidateId: string,
    organisationId: string,
    jobId: string
  ) {
    await this.findById(candidateId, organisationId);

    return prisma.candidateJobMatchAnalysis.findFirst({
      where: {
        candidateId,
        organisationId,
        jobId,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async saveJobMatchAnalysisForJob(
    candidateId: string,
    organisationId: string,
    jobId: string,
    applicationId: string | null,
    jobDescription: string,
    analysis: JobMatchResult
  ) {
    await this.findById(candidateId, organisationId);

    return prisma.candidateJobMatchAnalysis.upsert({
      where: {
        organisationId_candidateId_jobId: {
          organisationId,
          candidateId,
          jobId,
        },
      },
      create: {
        candidateId,
        organisationId,
        jobId,
        applicationId,
        jobDescription,
        matchScore: analysis.matchScore,
        recommendation: analysis.recommendation,
        analysisJson: analysis as unknown as Prisma.InputJsonValue,
      },
      update: {
        applicationId: applicationId ?? undefined,
        jobDescription,
        matchScore: analysis.matchScore,
        recommendation: analysis.recommendation,
        analysisJson: analysis as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async getLatestJobMatchAnalysis(candidateId: string, organisationId: string) {
    await this.findById(candidateId, organisationId);

    return prisma.candidateJobMatchAnalysis.findFirst({
      where: { candidateId, organisationId },
      orderBy: { createdAt: "desc" },
    });
  }

  async getJobMatchAnalysisById(
    analysisId: string,
    candidateId: string,
    organisationId: string
  ) {
    await this.findById(candidateId, organisationId);

    const analysis = await prisma.candidateJobMatchAnalysis.findFirst({
      where: { id: analysisId, candidateId, organisationId },
    });

    if (!analysis) {
      throw new AppError("Job match analysis not found", 404);
    }

    return analysis;
  }

  async saveJobMatchInterviewQuestions(
    analysisId: string,
    candidateId: string,
    organisationId: string,
    questions: import("@/lib/validations/job-match").JobMatchInterviewQuestions
  ) {
    await this.getJobMatchAnalysisById(analysisId, candidateId, organisationId);

    return prisma.candidateJobMatchAnalysis.update({
      where: { id: analysisId },
      data: {
        interviewQuestionsJson: questions as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async saveJobMatchRecruiterEmail(
    analysisId: string,
    candidateId: string,
    organisationId: string,
    template: import("@/lib/validations/job-match").RecruiterEmailTemplate,
    email: import("@/lib/validations/job-match").RecruiterEmail
  ) {
    const existing = await this.getJobMatchAnalysisById(
      analysisId,
      candidateId,
      organisationId
    );

    const current =
      (existing.recruiterEmailsJson as Record<string, unknown> | null) ?? {};

    return prisma.candidateJobMatchAnalysis.update({
      where: { id: analysisId },
      data: {
        recruiterEmailsJson: {
          ...current,
          [template]: {
            ...email,
            generatedAt: new Date().toISOString(),
          },
        } as Prisma.InputJsonValue,
      },
    });
  }
}

export const candidateRepository = new CandidateRepository();

export type { CandidateListFilters };

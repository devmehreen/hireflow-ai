import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import {
  analyseJobMatch,
  JobMatchAnalysisError,
} from "@/lib/ai/analyse-job-match";
import {
  generateCandidateComparison,
} from "@/lib/ai/generate-candidate-comparison";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import {
  buildCandidateIdsKey,
  normalizeCandidateIds,
  parseCandidateComparisonResult,
  type CandidateComparisonResult,
} from "@/lib/validations/candidate-comparison";
import {
  buildComparisonSummaryInsights,
  buildJobDescriptionText,
  serializeComparisonCandidate,
  type ComparisonCandidateProfile,
  type ComparisonSummaryInsights,
} from "@/features/comparisons/comparison-utils";
import type { Prisma } from "@prisma/client";

export type CandidateAnalysisStatus = "reused" | "created" | "error";

export interface CandidateAnalysisResult {
  candidateId: string;
  status: CandidateAnalysisStatus;
  error?: {
    code: string;
    message: string;
  };
}

function isMissingComparisonTableError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2021"
  );
}

function isJobMatchSchemaMismatchError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  const prismaError = error as { code?: string; message?: string };
  const message = prismaError.message ?? "";

  if (
    prismaError.code === "P2022" &&
    message.includes("CandidateJobMatchAnalysis")
  ) {
    return true;
  }

  return (
    message.includes("CandidateJobMatchAnalysis.jobId") ||
    (message.includes("CandidateJobMatchAnalysis") &&
      message.includes("does not exist in the current database"))
  );
}

function jobMatchSchemaMismatchError(): { code: string; message: string } {
  return {
    code: "SCHEMA_MIGRATION_REQUIRED",
    message:
      "Job-match analysis storage is not available until the database migration is applied.",
  };
}

function mapJobMatchError(error: unknown): { code: string; message: string } {
  if (isJobMatchSchemaMismatchError(error)) {
    return jobMatchSchemaMismatchError();
  }
  if (error instanceof JobMatchAnalysisError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof AppError) {
    return {
      code: error.statusCode === 404 ? "NOT_FOUND" : "REQUEST_FAILED",
      message: error.message,
    };
  }
  return {
    code: "INTERNAL_ERROR",
    message: "Something went wrong while analysing this candidate.",
  };
}

export class ComparisonRepository {
  private async findStoredComparison(
    organisationId: string,
    jobId: string,
    candidateIdsKey: string
  ) {
    try {
      return await prisma.candidateComparison.findUnique({
        where: {
          organisationId_jobId_candidateIdsKey: {
            organisationId,
            jobId,
            candidateIdsKey,
          },
        },
      });
    } catch (error) {
      if (isMissingComparisonTableError(error)) {
        if (process.env.NODE_ENV === "development") {
          console.warn(
            "[comparison] CandidateComparison table missing; returning manual comparison only"
          );
        }
        return null;
      }
      throw error;
    }
  }

  private logComparisonLoad(details: {
    jobId: string;
    candidateIds: string[];
    organisationId: string;
    applicationCount: number;
    storedComparisonFound: boolean;
  }) {
    if (process.env.NODE_ENV !== "development") return;
    console.info("[comparison] load", {
      jobId: details.jobId,
      candidateIds: details.candidateIds,
      organisationId: details.organisationId,
      applicationCount: details.applicationCount,
      storedComparisonFound: details.storedComparisonFound,
    });
  }

  async validateJobComparisonAccess(
    organisationId: string,
    jobId: string,
    candidateIds: string[]
  ) {
    const normalizedIds = normalizeCandidateIds(candidateIds);

    const job = await prisma.job.findFirst({
      where: { id: jobId, organisationId },
    });

    if (!job) {
      throw new AppError("Job not found", 404);
    }

    const applications = await prisma.application.findMany({
      where: {
        organisationId,
        jobId,
        candidateId: { in: normalizedIds },
        status: "ACTIVE",
      },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            currentJobTitle: true,
            city: true,
            country: true,
            yearsOfExperience: true,
            source: true,
          },
        },
      },
    });

    if (applications.length !== normalizedIds.length) {
      throw new AppError(
        "One or more candidates are not applicants for this job",
        400
      );
    }

    const applicationCandidateIds = new Set(
      applications.map((application) => application.candidateId)
    );

    if (normalizedIds.some((id) => !applicationCandidateIds.has(id))) {
      throw new AppError(
        "One or more candidates are not applicants for this job",
        400
      );
    }

    return { job, applications, candidateIds: normalizedIds };
  }

  private async loadJobSpecificAnalyses(
    organisationId: string,
    jobId: string,
    candidateIds: string[]
  ) {
    try {
      const analyses = await prisma.candidateJobMatchAnalysis.findMany({
        where: {
          organisationId,
          jobId,
          candidateId: { in: candidateIds },
        },
        orderBy: { createdAt: "desc" },
      });

      const byCandidate = new Map<string, (typeof analyses)[number]>();
      for (const analysis of analyses) {
        if (!byCandidate.has(analysis.candidateId)) {
          byCandidate.set(analysis.candidateId, analysis);
        }
      }
      return byCandidate;
    } catch (error) {
      if (isJobMatchSchemaMismatchError(error)) {
        if (process.env.NODE_ENV === "development") {
          console.warn(
            "[comparison] CandidateJobMatchAnalysis.jobId column missing; returning manual comparison without job-match scores. Apply migration 20260801080000_add_job_match_job_id."
          );
        }
        return new Map();
      }
      throw error;
    }
  }

  private buildCandidateProfiles(
    applications: Awaited<
      ReturnType<ComparisonRepository["validateJobComparisonAccess"]>
    >["applications"],
    analysesByCandidate: Map<
      string,
      Awaited<ReturnType<typeof prisma.candidateJobMatchAnalysis.findFirst>>
    >,
    orderedCandidateIds: string[]
  ): ComparisonCandidateProfile[] {
    const profiles = applications.map((application) =>
      serializeComparisonCandidate({
        application,
        jobMatchAnalysis:
          analysesByCandidate.get(application.candidateId) ?? null,
      })
    );

    return orderedCandidateIds
      .map((candidateId) =>
        profiles.find((profile) => profile.candidateId === candidateId)
      )
      .filter((profile): profile is ComparisonCandidateProfile => profile != null);
  }

  async getComparisonView(
    organisationId: string,
    jobId: string,
    candidateIds: string[]
  ) {
    const { job, applications, candidateIds: normalizedIds } =
      await this.validateJobComparisonAccess(organisationId, jobId, candidateIds);

    const analysesByCandidate = await this.loadJobSpecificAnalyses(
      organisationId,
      jobId,
      normalizedIds
    );

    const orderedCandidates = this.buildCandidateProfiles(
      applications,
      analysesByCandidate,
      normalizedIds
    );

    const candidateIdsKey = buildCandidateIdsKey(normalizedIds);
    const storedComparison = await this.findStoredComparison(
      organisationId,
      jobId,
      candidateIdsKey
    );

    let aiComparison: CandidateComparisonResult | null = null;
    if (storedComparison) {
      try {
        aiComparison = parseCandidateComparisonResult(
          storedComparison.comparisonJson
        );
      } catch {
        aiComparison = null;
      }
    }

    this.logComparisonLoad({
      jobId,
      candidateIds: normalizedIds,
      organisationId,
      applicationCount: applications.length,
      storedComparisonFound: storedComparison != null,
    });

    return {
      job: {
        id: job.id,
        title: job.title,
      },
      candidateIds: normalizedIds,
      candidates: orderedCandidates,
      summary: buildComparisonSummaryInsights(orderedCandidates),
      aiComparison,
      aiComparisonCreatedAt: storedComparison?.createdAt.toISOString() ?? null,
    };
  }

  async ensureJobMatchAnalyses(
    organisationId: string,
    jobId: string,
    candidateIds: string[],
    options: {
      regenerate?: boolean;
      candidateId?: string;
    } = {}
  ) {
    const { job, applications, candidateIds: normalizedIds } =
      await this.validateJobComparisonAccess(organisationId, jobId, candidateIds);

    if (!job.description.trim()) {
      throw new AppError(
        "This job needs a description before candidates can be analysed.",
        400
      );
    }

    const jobDescription = buildJobDescriptionText(job);
    const targetApplications = applications.filter((application) => {
      if (options.candidateId) {
        return application.candidateId === options.candidateId;
      }
      return normalizedIds.includes(application.candidateId);
    });

    const analysisResults: CandidateAnalysisResult[] = [];

    const settled = await Promise.allSettled(
      targetApplications.map(async (application) =>
        this.runJobMatchAnalysisForCandidate({
          application,
          organisationId,
          jobId,
          jobDescription,
          regenerate: options.regenerate ?? false,
        })
      )
    );

    settled.forEach((result, index) => {
      const candidateId = targetApplications[index]?.candidateId;
      if (!candidateId) return;

      if (result.status === "fulfilled") {
        analysisResults.push(result.value);
        return;
      }

      analysisResults.push({
        candidateId,
        status: "error",
        error: mapJobMatchError(result.reason),
      });
    });

    const analysesByCandidate = await this.loadJobSpecificAnalyses(
      organisationId,
      jobId,
      normalizedIds
    );

    const orderedCandidates = this.buildCandidateProfiles(
      applications,
      analysesByCandidate,
      normalizedIds
    );

    const candidateIdsKey = buildCandidateIdsKey(normalizedIds);
    const storedComparison = await this.findStoredComparison(
      organisationId,
      jobId,
      candidateIdsKey
    );

    let aiComparison: CandidateComparisonResult | null = null;
    if (storedComparison) {
      try {
        aiComparison = parseCandidateComparisonResult(
          storedComparison.comparisonJson
        );
      } catch {
        aiComparison = null;
      }
    }

    return {
      job: {
        id: job.id,
        title: job.title,
      },
      candidateIds: normalizedIds,
      candidates: orderedCandidates,
      summary: buildComparisonSummaryInsights(orderedCandidates),
      aiComparison,
      aiComparisonCreatedAt: storedComparison?.createdAt.toISOString() ?? null,
      analysisResults: analysisResults.sort(
        (a, b) =>
          normalizedIds.indexOf(a.candidateId) -
          normalizedIds.indexOf(b.candidateId)
      ),
    };
  }

  private async runJobMatchAnalysisForCandidate({
    application,
    organisationId,
    jobId,
    jobDescription,
    regenerate,
  }: {
    application: Awaited<
      ReturnType<ComparisonRepository["validateJobComparisonAccess"]>
    >["applications"][number];
    organisationId: string;
    jobId: string;
    jobDescription: string;
    regenerate: boolean;
  }): Promise<CandidateAnalysisResult> {
    try {
      const existing = await candidateRepository.getJobMatchAnalysisForJob(
        application.candidateId,
        organisationId,
        jobId
      );

      if (existing && !regenerate) {
        return {
          candidateId: application.candidateId,
          status: "reused",
        };
      }

      const candidate = await candidateRepository.findById(
        application.candidateId,
        organisationId
      );

      const analysis = await analyseJobMatch(
        candidate,
        jobDescription,
        organisationId
      );

      await candidateRepository.saveJobMatchAnalysisForJob(
        application.candidateId,
        organisationId,
        jobId,
        application.id,
        jobDescription,
        analysis
      );

      return {
        candidateId: application.candidateId,
        status: "created",
      };
    } catch (error) {
      return {
        candidateId: application.candidateId,
        status: "error",
        error: mapJobMatchError(error),
      };
    }
  }

  async generateAiComparison(
    organisationId: string,
    jobId: string,
    candidateIds: string[],
    createdById: string,
    regenerate = false
  ) {
    const view = await this.getComparisonView(
      organisationId,
      jobId,
      candidateIds
    );

    const missingAnalyses = view.candidates.filter(
      (candidate) => candidate.jobMatch == null
    );
    if (missingAnalyses.length > 0) {
      throw new AppError(
        "Complete job-match analysis for all selected candidates before generating an AI comparison.",
        400
      );
    }

    if (!regenerate && view.aiComparison) {
      return {
        ...view,
        reused: true,
      };
    }

    const { job } = await this.validateJobComparisonAccess(
      organisationId,
      jobId,
      candidateIds
    );

    const comparison = await generateCandidateComparison(
      job,
      view.candidates,
      organisationId
    );

    const normalizedIds = normalizeCandidateIds(candidateIds);
    const candidateIdsKey = buildCandidateIdsKey(normalizedIds);

    await prisma.candidateComparison.upsert({
      where: {
        organisationId_jobId_candidateIdsKey: {
          organisationId,
          jobId,
          candidateIdsKey,
        },
      },
      create: {
        organisationId,
        jobId,
        candidateIdsKey,
        candidateIdsJson: normalizedIds,
        comparisonJson: comparison as unknown as Prisma.InputJsonValue,
        createdById,
      },
      update: {
        candidateIdsJson: normalizedIds,
        comparisonJson: comparison as unknown as Prisma.InputJsonValue,
        createdById,
      },
    });

    return {
      ...view,
      aiComparison: comparison,
      aiComparisonCreatedAt: new Date().toISOString(),
      reused: false,
    };
  }
}

export const comparisonRepository = new ComparisonRepository();

export type ComparisonView = Awaited<
  ReturnType<ComparisonRepository["getComparisonView"]>
> & {
  summary: ComparisonSummaryInsights;
};

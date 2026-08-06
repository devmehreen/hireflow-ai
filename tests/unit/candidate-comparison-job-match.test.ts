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
    job: { findFirst: jest.fn() },
    application: { findMany: jest.fn() },
    candidateJobMatchAnalysis: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
    candidateComparison: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

jest.mock("@/lib/ai/generate-candidate-comparison", () => ({
  generateCandidateComparison: jest.fn(),
}));

jest.mock("@/lib/ai/analyse-job-match", () => ({
  analyseJobMatch: jest.fn(),
  JobMatchAnalysisError: class JobMatchAnalysisError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
}));

jest.mock("@/features/candidates/repositories/candidate-repository", () => ({
  candidateRepository: {
    getJobMatchAnalysisForJob: jest.fn(),
    saveJobMatchAnalysisForJob: jest.fn(),
    findById: jest.fn(),
  },
}));

import { prisma } from "@/lib/db/prisma";
import { analyseJobMatch } from "@/lib/ai/analyse-job-match";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { comparisonRepository } from "@/features/comparisons/repositories/comparison-repository";
import { buildJobDescriptionText } from "@/features/comparisons/comparison-utils";

const organisationId = "org-1";
const jobId = "job-sswe";
const otherJobId = "job-ml";
const candidateA = "candidate-a";
const candidateB = "candidate-b";

const job = {
  id: jobId,
  title: "Senior Software Engineer",
  description: "Build scalable backend services for the platform.",
  department: "Engineering",
  location: "London",
  employmentType: "FULL_TIME" as const,
  workArrangement: "HYBRID" as const,
  requiredSkills: ["TypeScript", "Node.js"],
  preferredSkills: ["PostgreSQL"],
  requiredQualifications: [],
  preferredQualifications: [],
  experienceMin: 5,
  experienceMax: 10,
};

const applications = [
  {
    id: "app-a",
    candidateId: candidateA,
    stage: "INTERVIEW",
    appliedAt: new Date("2026-07-01T10:00:00.000Z"),
    candidate: {
      id: candidateA,
      firstName: "Emily",
      lastName: "Jones",
      currentJobTitle: "Software Engineer",
      city: "London",
      country: "UK",
      yearsOfExperience: 6,
      source: "Referral",
    },
  },
  {
    id: "app-b",
    candidateId: candidateB,
    stage: "SCREENING",
    appliedAt: new Date("2026-07-02T10:00:00.000Z"),
    candidate: {
      id: candidateB,
      firstName: "James",
      lastName: "Smith",
      currentJobTitle: "ML Engineer",
      city: "Manchester",
      country: "UK",
      yearsOfExperience: 4,
      source: "LinkedIn",
    },
  },
];

const analysisRecord = {
  id: "analysis-a",
  candidateId: candidateA,
  jobId,
  jobDescription: buildJobDescriptionText(job),
  matchScore: 82,
  recommendation: "good_match",
  analysisJson: {
    matchScore: 82,
    recommendation: "good_match",
    confidence: "high",
    summary: "Strong backend fit.",
    strengths: ["TypeScript"],
    gaps: [],
    matchedSkills: ["TypeScript"],
    missingSkills: [],
    experienceAssessment: "Relevant experience.",
    educationAssessment: "Relevant degree.",
    interviewFocus: ["System design"],
  },
  createdAt: new Date(),
};

describe("job-specific comparison analyses", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue(null);
  });

  it("ignores stored analyses linked to a different job", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockImplementation(
      ({ where }: { where: { jobId?: string } }) => {
        const records = [
          {
            ...analysisRecord,
            jobId: otherJobId,
            matchScore: 95,
          },
        ];
        return Promise.resolve(
          records.filter((record) => record.jobId === where.jobId)
        );
      }
    );

    const view = await comparisonRepository.getComparisonView(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(view.candidates[0].jobMatch).toBeNull();
    expect(view.candidates[1].jobMatch).toBeNull();
  });

  it("reuses a stored same-job analysis without calling Gemini", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      analysisRecord,
    ]);

    const view = await comparisonRepository.getComparisonView(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(analyseJobMatch).not.toHaveBeenCalled();
    expect(view.candidates[0].jobMatch?.matchScore).toBe(82);
    expect(view.candidates[1].jobMatch).toBeNull();
  });

  it("runs automatic analysis only for candidates missing same-job results", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      analysisRecord,
    ]);
    (candidateRepository.getJobMatchAnalysisForJob as jest.Mock).mockImplementation(
      (_candidateId: string, _orgId: string, requestedJobId: string) => {
        if (requestedJobId !== jobId) return Promise.resolve(null);
        return Promise.resolve(
          _candidateId === candidateA ? analysisRecord : null
        );
      }
    );
    (candidateRepository.findById as jest.Mock).mockResolvedValue({
      id: candidateB,
      firstName: "James",
      lastName: "Smith",
    });
    (analyseJobMatch as jest.Mock).mockResolvedValue(analysisRecord.analysisJson);
    (candidateRepository.saveJobMatchAnalysisForJob as jest.Mock).mockResolvedValue(
      {
        ...analysisRecord,
        candidateId: candidateB,
      }
    );

    const result = await comparisonRepository.ensureJobMatchAnalyses(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(analyseJobMatch).toHaveBeenCalledTimes(1);
    expect(analyseJobMatch).toHaveBeenCalledWith(
      expect.objectContaining({ id: candidateB }),
      buildJobDescriptionText(job),
      organisationId
    );
    expect(result.analysisResults).toEqual(
      expect.arrayContaining([
        { candidateId: candidateA, status: "reused" },
        { candidateId: candidateB, status: "created" },
      ])
    );
  });

  it("reuses existing same-job analysis on refresh without duplicate Gemini calls", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      analysisRecord,
      { ...analysisRecord, id: "analysis-b", candidateId: candidateB, matchScore: 70 },
    ]);
    (candidateRepository.getJobMatchAnalysisForJob as jest.Mock)
      .mockResolvedValueOnce(analysisRecord)
      .mockResolvedValueOnce({ ...analysisRecord, candidateId: candidateB });

    const result = await comparisonRepository.ensureJobMatchAnalyses(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(analyseJobMatch).not.toHaveBeenCalled();
    expect(result.analysisResults).toEqual([
      { candidateId: candidateA, status: "reused" },
      { candidateId: candidateB, status: "reused" },
    ]);
  });

  it("keeps successful candidates when one analysis fails", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      analysisRecord,
    ]);
    (candidateRepository.getJobMatchAnalysisForJob as jest.Mock)
      .mockResolvedValueOnce(analysisRecord)
      .mockResolvedValueOnce(null);
    (candidateRepository.findById as jest.Mock).mockResolvedValue({
      id: candidateB,
    });
    (analyseJobMatch as jest.Mock).mockRejectedValue(
      new Error("GEMINI_RATE_LIMIT")
    );

    const result = await comparisonRepository.ensureJobMatchAnalyses(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(result.analysisResults).toEqual(
      expect.arrayContaining([
        { candidateId: candidateA, status: "reused" },
        expect.objectContaining({
          candidateId: candidateB,
          status: "error",
        }),
      ])
    );
    expect(result.candidates[0].jobMatch?.matchScore).toBe(82);
  });

  it("returns manual comparison when schema mismatch prevents storing analyses", async () => {
    const schemaError = {
      code: "P2022",
      message:
        "The column `CandidateJobMatchAnalysis.jobId` does not exist in the current database.",
    };

    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockRejectedValue(
      schemaError
    );
    (candidateRepository.getJobMatchAnalysisForJob as jest.Mock).mockRejectedValue(
      schemaError
    );
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue(null);

    const result = await comparisonRepository.ensureJobMatchAnalyses(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(result.candidates).toHaveLength(2);
    expect(result.candidates.every((candidate) => candidate.jobMatch == null)).toBe(
      true
    );
    expect(result.analysisResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          candidateId: candidateA,
          status: "error",
          error: expect.objectContaining({ code: "SCHEMA_MIGRATION_REQUIRED" }),
        }),
        expect.objectContaining({
          candidateId: candidateB,
          status: "error",
          error: expect.objectContaining({ code: "SCHEMA_MIGRATION_REQUIRED" }),
        }),
      ])
    );
    expect(analyseJobMatch).not.toHaveBeenCalled();
  });

  it("retry regenerates analysis for a single failed candidate", async () => {
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      analysisRecord,
    ]);
    (candidateRepository.getJobMatchAnalysisForJob as jest.Mock)
      .mockResolvedValueOnce(analysisRecord)
      .mockResolvedValueOnce(null);
    (candidateRepository.findById as jest.Mock).mockResolvedValue({
      id: candidateB,
      firstName: "James",
      lastName: "Smith",
    });
    (analyseJobMatch as jest.Mock).mockResolvedValue({
      ...analysisRecord.analysisJson,
      matchScore: 74,
    });
    (candidateRepository.saveJobMatchAnalysisForJob as jest.Mock).mockResolvedValue({
      ...analysisRecord,
      id: "analysis-b",
      candidateId: candidateB,
      matchScore: 74,
    });

    const result = await comparisonRepository.ensureJobMatchAnalyses(
      organisationId,
      jobId,
      [candidateA, candidateB],
      { candidateId: candidateB, regenerate: true }
    );

    expect(analyseJobMatch).toHaveBeenCalledTimes(1);
    expect(result.analysisResults).toEqual(
      expect.arrayContaining([
        { candidateId: candidateB, status: "created" },
      ])
    );
  });
});

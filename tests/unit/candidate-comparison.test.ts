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
    candidateJobMatchAnalysis: { findMany: jest.fn() },
    candidateComparison: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

jest.mock("@/lib/ai/generate-candidate-comparison", () => ({
  generateCandidateComparison: jest.fn(),
  CandidateComparisonError: class CandidateComparisonError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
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
import { generateCandidateComparison } from "@/lib/ai/generate-candidate-comparison";
import { comparisonRepository } from "@/features/comparisons/repositories/comparison-repository";
import { buildJobDescriptionText } from "@/features/comparisons/comparison-utils";
import { AppError } from "@/lib/api/errors";
import {
  buildCandidateIdsKey,
  candidateComparisonResultSchema,
  comparisonCandidateIdsSchema,
  normalizeCandidateIds,
} from "@/lib/validations/candidate-comparison";

const organisationId = "org-1";
const jobId = "job-1";
const candidateA = "candidate-a";
const candidateB = "candidate-b";
const candidateC = "candidate-c";

const job = {
  id: jobId,
  title: "Registered Nurse - ICU",
  description: "ICU nursing role with critical care experience required.",
  department: "Nursing",
  location: "London",
  employmentType: "FULL_TIME" as const,
  workArrangement: "ON_SITE" as const,
  requiredSkills: ["Critical care", "Ventilation"],
  preferredSkills: ["ECMO"],
  requiredQualifications: ["NMC registration"],
  preferredQualifications: [],
  experienceMin: 3,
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
      firstName: "James",
      lastName: "Smith",
      currentJobTitle: "ICU Nurse",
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
      firstName: "Emily",
      lastName: "Jones",
      currentJobTitle: "Staff Nurse",
      city: "Manchester",
      country: "UK",
      yearsOfExperience: 4,
      source: "LinkedIn",
    },
  },
];

function mockJobMatchAnalysesForBoth() {
  const jobDescription = buildJobDescriptionText(job);
  const baseAnalysisJson = {
    recommendation: "strong_match" as const,
    confidence: "high" as const,
    summary: "Strong ICU fit.",
    strengths: ["ICU experience"],
    gaps: [],
    matchedSkills: ["Critical care"],
    missingSkills: [],
    experienceAssessment: "Relevant experience.",
    educationAssessment: "Relevant qualification.",
    interviewFocus: ["Ventilation management"],
  };

  return [
    {
      id: "analysis-a",
      candidateId: candidateA,
      jobId,
      jobDescription,
      matchScore: 88,
      recommendation: "strong_match",
      analysisJson: { ...baseAnalysisJson, matchScore: 88 },
      createdAt: new Date(),
    },
    {
      id: "analysis-b",
      candidateId: candidateB,
      jobId,
      jobDescription,
      matchScore: 72,
      recommendation: "good_match",
      analysisJson: { ...baseAnalysisJson, matchScore: 72, recommendation: "good_match" },
      createdAt: new Date(),
    },
  ];
}

describe("comparisonCandidateIdsSchema", () => {
  it("accepts selecting 2 candidates", () => {
    const result = comparisonCandidateIdsSchema.safeParse([candidateA, candidateB]);
    expect(result.success).toBe(true);
  });

  it("blocks selecting more than 4 candidates", () => {
    const result = comparisonCandidateIdsSchema.safeParse([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(result.success).toBe(false);
  });
});

describe("candidateComparisonResultSchema", () => {
  it("allows null recommendedCandidateId", () => {
    const result = candidateComparisonResultSchema.safeParse({
      recommendedCandidateId: null,
      recommendation: "Insufficient evidence to recommend a single candidate.",
      ranking: [
        { candidateId: candidateA, rank: 1, reason: "Stronger ICU evidence." },
        { candidateId: candidateB, rank: 2, reason: "Good baseline fit." },
      ],
      keyTradeOffs: ["Experience depth vs breadth"],
      interviewRecommendations: [
        { candidateId: candidateA, focusAreas: ["Critical care cases"] },
      ],
      confidence: "low",
    });

    expect(result.success).toBe(true);
  });
});

describe("buildCandidateIdsKey", () => {
  it("does not create duplicate keys when candidate order differs", () => {
    const first = buildCandidateIdsKey(normalizeCandidateIds([candidateB, candidateA]));
    const second = buildCandidateIdsKey(normalizeCandidateIds([candidateA, candidateB]));
    expect(first).toBe(second);
    expect(first).toBe("candidate-a,candidate-b");
  });
});

describe("comparisonRepository access control", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects candidates that are not applicants for the job", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue([applications[0]]);

    await expect(
      comparisonRepository.validateJobComparisonAccess(organisationId, jobId, [
        candidateA,
        candidateB,
      ])
    ).rejects.toBeInstanceOf(AppError);
  });

  it("rejects another organisation from accessing the job", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      comparisonRepository.validateJobComparisonAccess("org-other", jobId, [
        candidateA,
        candidateB,
      ])
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("reuses stored AI comparison for the same candidate set", async () => {
    const storedComparison = {
      recommendedCandidateId: candidateA,
      recommendation: "James shows the strongest ICU fit.",
      ranking: [
        { candidateId: candidateA, rank: 1, reason: "Higher match score." },
        { candidateId: candidateB, rank: 2, reason: "Solid but lighter ICU depth." },
      ],
      keyTradeOffs: ["ICU depth vs broader ward experience"],
      interviewRecommendations: [],
      confidence: "medium",
    };

    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue(
      mockJobMatchAnalysesForBoth()
    );
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue({
      id: "comparison-1",
      comparisonJson: storedComparison,
      createdAt: new Date(),
    });

    const result = await comparisonRepository.generateAiComparison(
      organisationId,
      jobId,
      [candidateB, candidateA],
      "user-1",
      false
    );

    expect(generateCandidateComparison).not.toHaveBeenCalled();
    expect(result.reused).toBe(true);
    expect(result.aiComparison?.recommendedCandidateId).toBe(candidateA);
  });

  it("handles malformed stored comparison safely and regenerates when requested", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue(
      mockJobMatchAnalysesForBoth()
    );
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue({
      id: "comparison-1",
      comparisonJson: { invalid: true },
      createdAt: new Date(),
    });
    (generateCandidateComparison as jest.Mock).mockResolvedValue({
      recommendedCandidateId: null,
      recommendation: "Both candidates need more evidence.",
      ranking: [
        { candidateId: candidateA, rank: 1, reason: "Slightly stronger profile." },
        { candidateId: candidateB, rank: 2, reason: "Needs validation." },
      ],
      keyTradeOffs: [],
      interviewRecommendations: [],
      confidence: "low",
    });
    (prisma.candidateComparison.upsert as jest.Mock).mockResolvedValue({});

    const result = await comparisonRepository.generateAiComparison(
      organisationId,
      jobId,
      [candidateA, candidateB],
      "user-1",
      true
    );

    expect(generateCandidateComparison).toHaveBeenCalled();
    expect(result.aiComparison?.recommendedCandidateId).toBeNull();
  });

  it("blocks AI comparison until all candidates have job-specific analyses", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      mockJobMatchAnalysesForBoth()[0],
    ]);
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(
      comparisonRepository.generateAiComparison(
        organisationId,
        jobId,
        [candidateA, candidateB],
        "user-1",
        false
      )
    ).rejects.toMatchObject({
      message:
        "Complete job-match analysis for all selected candidates before generating an AI comparison.",
    });

    expect(generateCandidateComparison).not.toHaveBeenCalled();
  });
});

describe("stored job-match analysis reuse", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads same-job analysis without calling Gemini for individual candidates", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([
      {
        id: "analysis-a",
        candidateId: candidateA,
        jobId,
        jobDescription: buildJobDescriptionText(job),
        matchScore: 88,
        recommendation: "strong_match",
        analysisJson: {
          matchScore: 88,
          recommendation: "strong_match",
          confidence: "high",
          summary: "Strong ICU fit.",
          strengths: ["ICU experience"],
          gaps: [],
          matchedSkills: ["Critical care"],
          missingSkills: [],
          experienceAssessment: "6 years ICU experience.",
          educationAssessment: "Relevant nursing qualification.",
          interviewFocus: ["Ventilation management"],
        },
        createdAt: new Date(),
      },
    ]);
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue(null);

    const view = await comparisonRepository.getComparisonView(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(generateCandidateComparison).not.toHaveBeenCalled();
    expect(view.candidates[0].jobMatch?.matchScore).toBe(88);
    expect(view.candidates[1].jobMatch).toBeNull();
  });

  it("returns manual comparison when CandidateComparison table is missing", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.candidateComparison.findUnique as jest.Mock).mockRejectedValue({
      code: "P2021",
      message:
        "The table `public.CandidateComparison` does not exist in the current database.",
    });

    const view = await comparisonRepository.getComparisonView(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(view.candidates).toHaveLength(2);
    expect(view.aiComparison).toBeNull();
    expect(view.aiComparisonCreatedAt).toBeNull();
  });

  it("returns manual comparison when job-match jobId column is missing", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(job);
    (prisma.application.findMany as jest.Mock).mockResolvedValue(applications);
    (prisma.candidateJobMatchAnalysis.findMany as jest.Mock).mockRejectedValue({
      code: "P2022",
      message:
        "The column `CandidateJobMatchAnalysis.jobId` does not exist in the current database.",
    });
    (prisma.candidateComparison.findUnique as jest.Mock).mockResolvedValue(null);

    const view = await comparisonRepository.getComparisonView(
      organisationId,
      jobId,
      [candidateA, candidateB]
    );

    expect(view.candidates).toHaveLength(2);
    expect(view.candidates.every((candidate) => candidate.jobMatch == null)).toBe(
      true
    );
    expect(view.candidates[0]?.fullName).toBe("James Smith");
    expect(view.candidates[1]?.fullName).toBe("Emily Jones");
  });
});

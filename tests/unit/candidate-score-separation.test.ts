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

jest.mock("@/lib/ai/openai", () => ({
  naturalLanguageSearch: jest.fn(),
  compareCandidates: jest.fn(),
  analyzeCandidate: jest.fn(),
}));

jest.mock("@/lib/documents/parser", () => ({
  parseDocument: jest.fn(),
}));

jest.mock("@/lib/storage/index", () => ({
  uploadFile: jest.fn(),
  validateFile: jest.fn(),
  deleteFile: jest.fn(),
}));

jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    candidate: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    application: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    candidateJobMatchAnalysis: {
      findMany: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import {
  buildCandidateListMatchSummary,
  buildJobMatchAnalysisMap,
  buildJobMatchScoreMap,
  getJobMatchScore,
  jobMatchScoreKey,
} from "@/features/candidates/candidate-score-utils";
import { CandidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { ApplicationRepository } from "@/features/applications/repositories/application-repository";

describe("candidate-score-utils", () => {
  const emilyId = "candidate-emily";
  const sweJobId = "job-swe";
  const mlJobId = "job-ml";

  const analyses = [
    {
      candidateId: emilyId,
      jobId: sweJobId,
      matchScore: 68,
      recommendation: "good_match",
    },
    {
      candidateId: emilyId,
      jobId: mlJobId,
      matchScore: 95,
      recommendation: "strong_match",
    },
  ];

  describe("buildJobMatchScoreMap", () => {
    it("stores scores keyed by candidate and job", () => {
      const map = buildJobMatchScoreMap(analyses);

      expect(getJobMatchScore(map, emilyId, sweJobId)).toBe(68);
      expect(getJobMatchScore(map, emilyId, mlJobId)).toBe(95);
    });

    it("does not overwrite one job score when another job is analysed", () => {
      const map = buildJobMatchScoreMap([
        { candidateId: emilyId, jobId: mlJobId, matchScore: 95 },
      ]);

      expect(getJobMatchScore(map, emilyId, sweJobId)).toBeNull();

      map.set(jobMatchScoreKey(emilyId, sweJobId), 68);

      expect(getJobMatchScore(map, emilyId, mlJobId)).toBe(95);
      expect(getJobMatchScore(map, emilyId, sweJobId)).toBe(68);
    });
  });

  describe("buildCandidateListMatchSummary", () => {
    const analysisMap = buildJobMatchAnalysisMap(analyses);

    it("shows a single application match only when there is exactly one analysed application", () => {
      const summary = buildCandidateListMatchSummary(
        [{ id: "app-1", jobId: sweJobId, job: { title: "Senior Software Engineer" } }],
        analysisMap,
        emilyId
      );

      expect(summary.activeApplicationCount).toBe(1);
      expect(summary.hasAnalysedApplications).toBe(true);
      expect(summary.singleApplicationMatch).toEqual({
        jobTitle: "Senior Software Engineer",
        matchScore: 68,
        recommendation: "good_match",
      });
    });

    it("does not pick an arbitrary job score when there are multiple applications", () => {
      const summary = buildCandidateListMatchSummary(
        [
          { id: "app-1", jobId: sweJobId, job: { title: "Senior Software Engineer" } },
          { id: "app-2", jobId: mlJobId, job: { title: "Machine Learning Engineer" } },
        ],
        analysisMap,
        emilyId
      );

      expect(summary.activeApplicationCount).toBe(2);
      expect(summary.analysedApplicationCount).toBe(2);
      expect(summary.hasAnalysedApplications).toBe(true);
      expect(summary.singleApplicationMatch).toBeUndefined();
    });

    it("marks candidates with no analysed applications as not analysed", () => {
      const summary = buildCandidateListMatchSummary(
        [{ id: "app-1", jobId: "job-unscored", job: { title: "Product Manager" } }],
        analysisMap,
        emilyId
      );

      expect(summary.activeApplicationCount).toBe(1);
      expect(summary.analysedApplicationCount).toBe(0);
      expect(summary.hasAnalysedApplications).toBe(false);
      expect(summary.singleApplicationMatch).toBeUndefined();
    });

    it("keeps Emily's 95% and 68% scores stored separately", () => {
      expect(getJobMatchScore(buildJobMatchScoreMap(analyses), emilyId, mlJobId)).toBe(
        95
      );
      expect(getJobMatchScore(buildJobMatchScoreMap(analyses), emilyId, sweJobId)).toBe(
        68
      );
    });
  });
});

describe("CandidateRepository job match list behaviour", () => {
  const repository = new CandidateRepository();
  const organisationId = "org-1";
  const otherOrganisationId = "org-2";
  const emilyId = "candidate-emily";
  const sweJobId = "job-swe";
  const mlJobId = "job-ml";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not expose a universal profile score on candidate list rows", async () => {
    jest.mocked(prisma.candidate.findMany).mockResolvedValue([
      {
        id: emilyId,
        organisationId,
        firstName: "Emily",
        lastName: "Chen",
        email: "emily@example.com",
        appliedRole: "Engineer",
        currentStage: "APPLIED",
        skills: [],
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
        applications: [
          { id: "app-1", jobId: sweJobId, job: { title: "Senior Software Engineer" } },
          { id: "app-2", jobId: mlJobId, job: { title: "Machine Learning Engineer" } },
        ],
        _count: { applications: 2, documents: 0 },
      },
    ] as never);
    jest.mocked(prisma.candidate.count).mockResolvedValue(1);
    jest.mocked(prisma.candidateJobMatchAnalysis.findMany).mockResolvedValue([
      {
        candidateId: emilyId,
        jobId: sweJobId,
        matchScore: 68,
        recommendation: "good_match",
      },
      {
        candidateId: emilyId,
        jobId: mlJobId,
        matchScore: 95,
        recommendation: "strong_match",
      },
    ] as never);

    const result = await repository.list(organisationId);
    const candidate = result.candidates[0];

    expect(candidate).not.toHaveProperty("profileAnalysis");
    expect(candidate.applicationMatchSummary).toEqual({
      activeApplicationCount: 2,
      analysedApplicationCount: 2,
      hasAnalysedApplications: true,
      singleApplicationMatch: undefined,
    });
  });

  it("returns one analysed application with score and recommendation", async () => {
    jest.mocked(prisma.candidate.findMany).mockResolvedValue([
      {
        id: emilyId,
        applications: [
          { id: "app-1", jobId: mlJobId, job: { title: "Senior Machine Learning Engineer" } },
        ],
        _count: { applications: 1, documents: 0 },
      },
    ] as never);
    jest.mocked(prisma.candidate.count).mockResolvedValue(1);
    jest.mocked(prisma.candidateJobMatchAnalysis.findMany).mockResolvedValue([
      {
        candidateId: emilyId,
        jobId: mlJobId,
        matchScore: 95,
        recommendation: "strong_match",
      },
    ] as never);

    const result = await repository.list(organisationId);

    expect(result.candidates[0].applicationMatchSummary?.singleApplicationMatch).toEqual({
      jobTitle: "Senior Machine Learning Engineer",
      matchScore: 95,
      recommendation: "strong_match",
    });
  });

  it("enriches candidate applications with job-specific scores only", async () => {
    jest.mocked(prisma.candidate.findFirst).mockResolvedValue({
      id: emilyId,
      organisationId,
      applications: [
        {
          id: "app-1",
          jobId: sweJobId,
          job: { id: sweJobId, title: "Senior Software Engineer", status: "OPEN" },
        },
        {
          id: "app-2",
          jobId: mlJobId,
          job: { id: mlJobId, title: "Machine Learning Engineer", status: "OPEN" },
        },
      ],
      documents: [],
      notes: [],
      createdBy: null,
    } as never);
    jest.mocked(prisma.candidateJobMatchAnalysis.findMany).mockResolvedValue([
      { jobId: sweJobId, matchScore: 68, recommendation: "good_match" },
      { jobId: mlJobId, matchScore: 95, recommendation: "strong_match" },
    ] as never);

    const candidate = await repository.findById(emilyId, organisationId);

    expect(candidate.applications[0].jobMatchScore).toBe(68);
    expect(candidate.applications[0].jobMatchRecommendation).toBe("good_match");
    expect(candidate.applications[1].jobMatchScore).toBe(95);
    expect(candidate.applications[1].jobMatchRecommendation).toBe("strong_match");
  });

  it("never loads analyses from another organisation", async () => {
    jest.mocked(prisma.candidate.findMany).mockResolvedValue([] as never);
    jest.mocked(prisma.candidate.count).mockResolvedValue(0);

    await repository.list(otherOrganisationId);

    expect(prisma.candidateJobMatchAnalysis.findMany).not.toHaveBeenCalled();
  });
});

describe("ApplicationRepository job applicant scores", () => {
  const repository = new ApplicationRepository();
  const organisationId = "org-1";
  const jobId = "job-swe";
  const emilyId = "candidate-emily";
  const otherCandidateId = "candidate-other";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows only the score for the requested job on applicant lists", async () => {
    jest.mocked(prisma.application.findMany).mockResolvedValue([
      {
        id: "app-1",
        candidateId: emilyId,
        jobId,
        stage: "APPLIED",
        aiScore: 40,
        appliedAt: new Date("2026-02-01"),
        candidate: {
          id: emilyId,
          firstName: "Emily",
          lastName: "Chen",
          email: "emily@example.com",
          skills: [],
          currentJobTitle: null,
          source: null,
        },
        job: { id: jobId, title: "Senior Software Engineer", status: "OPEN" },
      },
      {
        id: "app-2",
        candidateId: otherCandidateId,
        jobId,
        stage: "APPLIED",
        aiScore: 55,
        appliedAt: new Date("2026-02-02"),
        candidate: {
          id: otherCandidateId,
          firstName: "Alex",
          lastName: "Smith",
          email: "alex@example.com",
          skills: [],
          currentJobTitle: null,
          source: null,
        },
        job: { id: jobId, title: "Senior Software Engineer", status: "OPEN" },
      },
    ] as never);
    jest.mocked(prisma.application.count).mockResolvedValue(2);
    jest.mocked(prisma.candidateJobMatchAnalysis.findMany).mockResolvedValue([
      { candidateId: emilyId, matchScore: 68 },
      { candidateId: otherCandidateId, matchScore: 72 },
    ] as never);

    const result = await repository.list(organisationId, { jobId });
    const applications = result.applications as Array<{
      aiScore: number | null;
      jobMatchScore: number | null;
    }>;

    expect(applications[0].jobMatchScore).toBe(72);
    expect(applications[1].jobMatchScore).toBe(68);
    expect(applications.every((app) => app.aiScore !== app.jobMatchScore)).toBe(
      true
    );
  });
});

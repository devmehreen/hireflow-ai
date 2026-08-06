import { prisma } from "@/lib/db/prisma";
import { formatInterviewDateTime } from "@/features/interviews/interview-display";
import { resolveTimezone } from "@/features/interviews/interview-scheduling";
import type {
  RecruitmentRetrievalResult,
  RetrievedCandidate,
  RetrievedJob,
} from "@/features/assistant/types";

const STOP_WORDS = new Set([
  "who",
  "what",
  "which",
  "where",
  "when",
  "why",
  "how",
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "our",
  "your",
  "has",
  "have",
  "had",
  "are",
  "was",
  "were",
  "best",
  "show",
  "find",
  "candidates",
  "candidate",
  "people",
  "person",
  "should",
  "would",
  "could",
  "about",
  "into",
  "over",
  "under",
  "their",
  "them",
  "they",
  "she",
  "his",
  "her",
  "all",
  "any",
  "can",
  "does",
  "did",
  "not",
  "but",
  "than",
  "then",
  "also",
  "know",
  "knows",
  "experience",
  "years",
  "year",
  "role",
  "roles",
  "job",
  "jobs",
  "interview",
  "interviewed",
  "interviews",
  "feedback",
  "match",
  "score",
  "highest",
  "strongest",
  "suitable",
  "reconsider",
  "previous",
  "applicants",
  "first",
  "better",
  "one",
  "two",
  "three",
]);

const MAX_CANDIDATES = 20;
const MAX_JOBS = 10;
const POOL_SIZE = 120;

export function extractSearchTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s+#.-]/gu, " ")
        .split(/\s+/)
        .map((term) => term.trim())
        .filter((term) => term.length > 1 && !STOP_WORDS.has(term))
    ),
  ];
}

function summariseFeedback(feedback: unknown): string | null {
  if (!feedback || typeof feedback !== "object") return null;
  const record = feedback as Record<string, unknown>;
  const parts: string[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string" && value.trim()) {
      parts.push(`${key}: ${value.trim()}`);
    }
  }
  return parts.length > 0 ? parts.slice(0, 3).join("; ") : JSON.stringify(record).slice(0, 240);
}

function scoreCandidate(
  candidate: {
    firstName: string;
    lastName: string;
    currentJobTitle: string | null;
    appliedRole: string | null;
    summary: string | null;
    skills: string[];
    recruiterNotes: string | null;
    tags: string[];
  },
  terms: string[],
  rawQuery: string
): number {
  if (terms.length === 0) return 1;

  const haystack = [
    candidate.firstName,
    candidate.lastName,
    candidate.currentJobTitle ?? "",
    candidate.appliedRole ?? "",
    candidate.summary ?? "",
    candidate.recruiterNotes ?? "",
    ...candidate.skills,
    ...candidate.tags,
  ]
    .join(" ")
    .toLowerCase();

  let score = 0;
  for (const term of terms) {
    if (haystack.includes(term)) score += 3;
    if (candidate.skills.some((skill) => skill.toLowerCase().includes(term))) {
      score += 5;
    }
  }

  if (rawQuery.toLowerCase().includes(candidate.lastName.toLowerCase())) {
    score += 8;
  }

  return score;
}

function buildContextText(
  candidates: RetrievedCandidate[],
  jobs: RetrievedJob[]
): string {
  return JSON.stringify(
    {
      candidates,
      jobs,
    },
    null,
    2
  );
}

export async function retrieveRecruitmentContext(
  organisationId: string,
  userId: string,
  query: string
): Promise<RecruitmentRetrievalResult> {
  const [candidateCount, jobCount] = await Promise.all([
    prisma.candidate.count({ where: { organisationId } }),
    prisma.job.count({ where: { organisationId } }),
  ]);

  const hasData = candidateCount > 0 || jobCount > 0;
  if (!hasData) {
    return {
      hasData: false,
      candidateCount,
      jobCount,
      candidates: [],
      jobs: [],
      contextText: "{}",
      allowedCandidateIds: new Set(),
    };
  }

  const terms = extractSearchTerms(query);

  const pool = await prisma.candidate.findMany({
    where: { organisationId },
    take: POOL_SIZE,
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      currentJobTitle: true,
      appliedRole: true,
      yearsOfExperience: true,
      skills: true,
      currentStage: true,
      summary: true,
      salaryExpectation: true,
      recruiterNotes: true,
      tags: true,
    },
  });

  const rankedIds = pool
    .map((candidate) => ({
      id: candidate.id,
      score: scoreCandidate(candidate, terms, query),
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, MAX_CANDIDATES)
    .map((entry) => entry.id);

  const selectedIds =
    rankedIds.length > 0
      ? rankedIds
      : pool.slice(0, Math.min(MAX_CANDIDATES, pool.length)).map((c) => c.id);

  const organisation = await prisma.organisation.findUnique({
    where: { id: organisationId },
    select: { timezone: true },
  });
  const timezone = resolveTimezone(organisation?.timezone);

  const [candidatesRaw, jobsRaw, applications, jobMatches, interviews, notes] =
    await Promise.all([
      prisma.candidate.findMany({
        where: { id: { in: selectedIds }, organisationId },
      }),
      prisma.job.findMany({
        where: { organisationId },
        take: MAX_JOBS,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          department: true,
          requiredSkills: true,
          status: true,
          description: true,
        },
      }),
      prisma.application.findMany({
        where: {
          organisationId,
          candidateId: { in: selectedIds },
        },
        select: {
          id: true,
          candidateId: true,
          stage: true,
          aiScore: true,
          job: { select: { title: true } },
        },
        take: 60,
      }),
      prisma.candidateJobMatchAnalysis.findMany({
        where: {
          organisationId,
          candidateId: { in: selectedIds },
        },
        orderBy: { matchScore: "desc" },
        take: 40,
        select: {
          candidateId: true,
          matchScore: true,
          recommendation: true,
          analysisJson: true,
          job: { select: { title: true } },
        },
      }),
      prisma.interview.findMany({
        where: {
          application: {
            organisationId,
            candidateId: { in: selectedIds },
          },
        },
        orderBy: { scheduledAt: "desc" },
        take: 40,
        select: {
          id: true,
          title: true,
          status: true,
          scheduledAt: true,
          rating: true,
          notes: true,
          feedback: true,
          application: {
            select: {
              candidateId: true,
              job: { select: { title: true } },
            },
          },
        },
      }),
      prisma.note.findMany({
        where: {
          candidateId: { in: selectedIds },
          candidate: { organisationId },
          OR: [{ isPrivate: false }, { authorId: userId }],
        },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          candidateId: true,
          content: true,
          author: {
            select: { firstName: true, lastName: true },
          },
        },
      }),
    ]);

  const jobs: RetrievedJob[] = jobsRaw
    .filter((job) => {
      if (terms.length === 0) return true;
      const haystack = [
        job.title,
        job.department ?? "",
        job.description,
        ...job.requiredSkills,
      ]
        .join(" ")
        .toLowerCase();
      return terms.some((term) => haystack.includes(term));
    })
    .slice(0, MAX_JOBS)
    .map((job) => ({
      id: job.id,
      title: job.title,
      department: job.department,
      requiredSkills: job.requiredSkills,
      status: job.status,
    }));

  const candidates: RetrievedCandidate[] = candidatesRaw.map((candidate) => {
    const candidateApplications = applications.filter(
      (application) => application.candidateId === candidate.id
    );
    const candidateMatches = jobMatches.filter(
      (match) => match.candidateId === candidate.id
    );
    const candidateInterviews = interviews.filter(
      (interview) => interview.application.candidateId === candidate.id
    );
    const candidateNotes = notes.filter(
      (note) => note.candidateId === candidate.id
    );

    return {
      id: candidate.id,
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      currentJobTitle: candidate.currentJobTitle,
      yearsOfExperience: candidate.yearsOfExperience,
      skills: candidate.skills,
      currentStage: candidate.currentStage,
      summary: candidate.summary,
      salaryExpectation: candidate.salaryExpectation,
      applications: candidateApplications.map((application) => ({
        id: application.id,
        stage: application.stage,
        jobTitle: application.job.title,
        aiScore: application.aiScore,
      })),
      jobMatches: candidateMatches.map((match) => ({
        jobTitle: match.job?.title ?? null,
        matchScore: match.matchScore,
        recommendation: match.recommendation,
        summary:
          match.analysisJson &&
          typeof match.analysisJson === "object" &&
          "summary" in match.analysisJson &&
          typeof (match.analysisJson as { summary?: unknown }).summary ===
            "string"
            ? ((match.analysisJson as { summary: string }).summary ?? null)
            : null,
      })),
      interviews: candidateInterviews.map((interview) => ({
        id: interview.id,
        title: interview.title,
        status: interview.status,
        scheduledAt: interview.scheduledAt.toISOString(),
        scheduledAtLocal: formatInterviewDateTime(
          interview.scheduledAt,
          timezone
        ),
        rating: interview.rating,
        notes: interview.notes,
        feedbackSummary: summariseFeedback(interview.feedback),
      })),
      notes: candidateNotes.map((note) => ({
        id: note.id,
        excerpt: note.content.slice(0, 220),
        authorName: `${note.author.firstName} ${note.author.lastName}`.trim(),
      })),
    };
  });

  const allowedCandidateIds = new Set(candidates.map((candidate) => candidate.id));

  return {
    hasData,
    candidateCount,
    jobCount,
    candidates,
    jobs: jobs.length > 0 ? jobs : jobsRaw.slice(0, MAX_JOBS).map((job) => ({
      id: job.id,
      title: job.title,
      department: job.department,
      requiredSkills: job.requiredSkills,
      status: job.status,
    })),
    contextText: buildContextText(candidates, jobs),
    allowedCandidateIds,
  };
}

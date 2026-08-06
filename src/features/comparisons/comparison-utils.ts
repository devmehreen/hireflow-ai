import type { Job } from "@prisma/client";
import {
  inferJobMatchConfidence,
  parseJobMatchResult,
  type JobMatchResult,
} from "@/lib/validations/job-match";
import { candidateFullName, formatLocation } from "@/features/candidates/types";

export function normalizeJobDescription(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function buildJobDescriptionText(
  job: Pick<
    Job,
    | "title"
    | "description"
    | "department"
    | "location"
    | "employmentType"
    | "workArrangement"
    | "requiredSkills"
    | "preferredSkills"
    | "requiredQualifications"
    | "preferredQualifications"
    | "experienceMin"
    | "experienceMax"
  >
): string {
  const sections = [
    `Job title: ${job.title}`,
    job.department ? `Department: ${job.department}` : null,
    job.location ? `Location: ${job.location}` : null,
    `Employment type: ${job.employmentType.replace(/_/g, " ")}`,
    `Work arrangement: ${job.workArrangement.replace(/_/g, " ")}`,
    "",
    job.description.trim(),
  ];

  if (job.requiredSkills.length > 0) {
    sections.push("", `Required skills: ${job.requiredSkills.join(", ")}`);
  }
  if (job.preferredSkills.length > 0) {
    sections.push(`Preferred skills: ${job.preferredSkills.join(", ")}`);
  }
  if (job.requiredQualifications.length > 0) {
    sections.push(
      `Required qualifications: ${job.requiredQualifications.join(", ")}`
    );
  }
  if (job.preferredQualifications.length > 0) {
    sections.push(
      `Preferred qualifications: ${job.preferredQualifications.join(", ")}`
    );
  }
  if (job.experienceMin != null || job.experienceMax != null) {
    const min = job.experienceMin ?? "any";
    const max = job.experienceMax ?? "any";
    sections.push(`Experience: ${min}–${max} years`);
  }

  return sections.filter((section) => section !== null).join("\n");
}

type StoredJobMatchAnalysis = {
  id: string;
  jobDescription: string;
  matchScore: number;
  recommendation: string;
  analysisJson: unknown;
  createdAt: Date;
};

export function findJobMatchAnalysisForJob(
  analyses: StoredJobMatchAnalysis[],
  job: Pick<Job, "title" | "description"> & Parameters<typeof buildJobDescriptionText>[0]
): StoredJobMatchAnalysis | null {
  if (analyses.length === 0) return null;

  const canonical = normalizeJobDescription(buildJobDescriptionText(job));
  const descriptionOnly = normalizeJobDescription(job.description);
  const normalizedTitle = normalizeJobDescription(job.title);

  for (const analysis of analyses) {
    const normalized = normalizeJobDescription(analysis.jobDescription);
    if (normalized === canonical || normalized === descriptionOnly) {
      return analysis;
    }
  }

  for (const analysis of analyses) {
    const normalized = normalizeJobDescription(analysis.jobDescription);
    if (
      normalized.includes(normalizedTitle) &&
      (normalized.includes(descriptionOnly.slice(0, 120)) ||
        descriptionOnly.includes(normalized.slice(0, 120)))
    ) {
      return analysis;
    }
  }

  return null;
}

export interface ComparisonCandidateProfile {
  candidateId: string;
  applicationId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  currentJobTitle: string | null;
  location: string | null;
  yearsOfExperience: number | null;
  stage: string;
  appliedAt: string;
  source: string | null;
  jobMatch: {
    analysisId: string;
    matchScore: number;
    recommendation: string;
    confidence: "high" | "medium" | "low";
    matchedSkills: string[];
    missingSkills: string[];
    strengths: string[];
    gaps: string[];
    experienceAssessment: string;
    educationAssessment: string;
    interviewFocus: string[];
    summary: string;
  } | null;
}

export function serializeComparisonCandidate(input: {
  application: {
    id: string;
    stage: string;
    appliedAt: Date;
    candidate: {
      id: string;
      firstName: string;
      lastName: string;
      currentJobTitle: string | null;
      city: string | null;
      country: string | null;
      yearsOfExperience: number | null;
      source: string | null;
    };
  };
  jobMatchAnalysis: StoredJobMatchAnalysis | null;
}): ComparisonCandidateProfile {
  const { application, jobMatchAnalysis } = input;
  const candidate = application.candidate;
  let jobMatch: ComparisonCandidateProfile["jobMatch"] = null;

  if (jobMatchAnalysis) {
    const parsed = parseJobMatchResult(jobMatchAnalysis.analysisJson);
    jobMatch = {
      analysisId: jobMatchAnalysis.id,
      matchScore: jobMatchAnalysis.matchScore,
      recommendation: jobMatchAnalysis.recommendation,
      confidence: inferJobMatchConfidence(parsed),
      matchedSkills: parsed.matchedSkills,
      missingSkills: parsed.missingSkills,
      strengths: parsed.strengths,
      gaps: parsed.gaps,
      experienceAssessment: parsed.experienceAssessment,
      educationAssessment: parsed.educationAssessment,
      interviewFocus: parsed.interviewFocus,
      summary: parsed.summary,
    };
  }

  return {
    candidateId: candidate.id,
    applicationId: application.id,
    firstName: candidate.firstName,
    lastName: candidate.lastName,
    fullName: candidateFullName(candidate),
    currentJobTitle: candidate.currentJobTitle,
    location: formatLocation(candidate) || null,
    yearsOfExperience: candidate.yearsOfExperience,
    stage: application.stage,
    appliedAt: application.appliedAt.toISOString(),
    source: candidate.source,
    jobMatch,
  };
}

export interface ComparisonSummaryInsights {
  highestMatchScore: {
    candidateId: string;
    candidateName: string;
    score: number;
  } | null;
  strongestTechnicalFit: {
    candidateId: string;
    candidateName: string;
    detail: string;
  } | null;
  strongestExperienceFit: {
    candidateId: string;
    candidateName: string;
    detail: string;
  } | null;
  mostSignificantGaps: string[];
  requiresFurtherReview: Array<{
    candidateId: string;
    candidateName: string;
    reason: string;
  }>;
}

export function buildComparisonSummaryInsights(
  candidates: ComparisonCandidateProfile[]
): ComparisonSummaryInsights {
  const withScores = candidates.filter((candidate) => candidate.jobMatch != null);

  const highestMatchScore =
    withScores.length > 0
      ? withScores.reduce((best, current) =>
          (current.jobMatch?.matchScore ?? 0) > (best.jobMatch?.matchScore ?? 0)
            ? current
            : best
        )
      : null;

  const strongestTechnicalFit =
    withScores.length > 0
      ? withScores.reduce((best, current) => {
          const currentCount = current.jobMatch?.matchedSkills.length ?? 0;
          const bestCount = best.jobMatch?.matchedSkills.length ?? 0;
          return currentCount > bestCount ? current : best;
        })
      : null;

  const strongestExperienceFit =
    withScores.length > 0
      ? withScores.reduce((best, current) => {
          const currentScore =
            current.jobMatch?.matchScore != null
              ? current.jobMatch.matchScore
              : 0;
          const bestScore = best.jobMatch?.matchScore ?? 0;
          const currentBreakdown = current.jobMatch?.experienceAssessment ?? "";
          const bestBreakdown = best.jobMatch?.experienceAssessment ?? "";
          if (currentBreakdown.length > bestBreakdown.length) return current;
          return currentScore > bestScore ? current : best;
        })
      : null;

  const gapCounts = new Map<string, number>();
  for (const candidate of withScores) {
    for (const gap of candidate.jobMatch?.gaps ?? []) {
      gapCounts.set(gap, (gapCounts.get(gap) ?? 0) + 1);
    }
  }

  const mostSignificantGaps = [...gapCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([gap]) => gap);

  const requiresFurtherReview = candidates
    .filter((candidate) => {
      if (!candidate.jobMatch) {
        return true;
      }
      return (
        candidate.jobMatch.confidence === "low" ||
        candidate.jobMatch.recommendation === "partial_match" ||
        candidate.jobMatch.recommendation === "weak_match"
      );
    })
    .map((candidate) => ({
      candidateId: candidate.candidateId,
      candidateName: candidate.fullName,
      reason: candidate.jobMatch
        ? candidate.jobMatch.confidence === "low"
          ? "Low confidence in AI job-match assessment"
          : "Partial or weak match against role requirements"
        : "No AI job-match analysis available for this role",
    }));

  return {
    highestMatchScore: highestMatchScore?.jobMatch
      ? {
          candidateId: highestMatchScore.candidateId,
          candidateName: highestMatchScore.fullName,
          score: highestMatchScore.jobMatch.matchScore,
        }
      : null,
    strongestTechnicalFit: strongestTechnicalFit?.jobMatch
      ? {
          candidateId: strongestTechnicalFit.candidateId,
          candidateName: strongestTechnicalFit.fullName,
          detail:
            strongestTechnicalFit.jobMatch.matchedSkills.slice(0, 4).join(", ") ||
            "Strongest matched skills profile",
        }
      : null,
    strongestExperienceFit: strongestExperienceFit?.jobMatch
      ? {
          candidateId: strongestExperienceFit.candidateId,
          candidateName: strongestExperienceFit.fullName,
          detail: strongestExperienceFit.jobMatch.experienceAssessment,
        }
      : null,
    mostSignificantGaps,
    requiresFurtherReview,
  };
}

export function buildComparisonFieldRows(
  candidates: ComparisonCandidateProfile[]
): Array<{
  key: string;
  label: string;
  values: Array<string | string[] | null>;
}> {
  return [
    {
      key: "currentJobTitle",
      label: "Current job title",
      values: candidates.map((c) => c.currentJobTitle),
    },
    {
      key: "location",
      label: "Location",
      values: candidates.map((c) => c.location),
    },
    {
      key: "yearsOfExperience",
      label: "Years of experience",
      values: candidates.map((c) =>
        c.yearsOfExperience != null
          ? String(c.yearsOfExperience)
          : "Experience unavailable"
      ),
    },
    {
      key: "stage",
      label: "Application stage",
      values: candidates.map((c) => c.stage),
    },
    {
      key: "appliedAt",
      label: "Applied date",
      values: candidates.map((c) => c.appliedAt),
    },
    {
      key: "source",
      label: "Source",
      values: candidates.map((c) => c.source),
    },
    {
      key: "matchScore",
      label: "Match score",
      values: candidates.map((c) =>
        c.jobMatch ? String(c.jobMatch.matchScore) : null
      ),
    },
    {
      key: "recommendation",
      label: "Recommendation",
      values: candidates.map((c) => c.jobMatch?.recommendation ?? null),
    },
    {
      key: "confidence",
      label: "Confidence",
      values: candidates.map((c) => c.jobMatch?.confidence ?? null),
    },
    {
      key: "matchedSkills",
      label: "Matched skills",
      values: candidates.map((c) => c.jobMatch?.matchedSkills ?? null),
    },
    {
      key: "missingSkills",
      label: "Missing skills",
      values: candidates.map((c) => c.jobMatch?.missingSkills ?? null),
    },
    {
      key: "strengths",
      label: "Strengths",
      values: candidates.map((c) => c.jobMatch?.strengths ?? null),
    },
    {
      key: "gaps",
      label: "Gaps",
      values: candidates.map((c) => c.jobMatch?.gaps ?? null),
    },
    {
      key: "experienceAssessment",
      label: "Experience assessment",
      values: candidates.map((c) => c.jobMatch?.experienceAssessment ?? null),
    },
    {
      key: "educationAssessment",
      label: "Education assessment",
      values: candidates.map((c) => c.jobMatch?.educationAssessment ?? null),
    },
    {
      key: "interviewFocus",
      label: "Interview focus",
      values: candidates.map((c) => c.jobMatch?.interviewFocus ?? null),
    },
  ];
}

export function filterComparisonRows(
  rows: ReturnType<typeof buildComparisonFieldRows>,
  options: { hideIdentical: boolean; showDifferencesOnly: boolean }
) {
  return rows.filter((row) => {
    const serialized = row.values.map((value) =>
      Array.isArray(value) ? value.join("|") : value ?? ""
    );
    const allEmpty = serialized.every((value) => value.length === 0);
    if (allEmpty) return false;

    const allSame = serialized.every((value) => value === serialized[0]);
    if (options.hideIdentical && allSame) return false;
    if (options.showDifferencesOnly && allSame) return false;
    return true;
  });
}

export type JobMatchResultForAi = JobMatchResult & {
  candidateId: string;
  candidateName: string;
};

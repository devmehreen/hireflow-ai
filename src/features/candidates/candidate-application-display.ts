import type { CandidateListMatchSummary } from "@/features/candidates/types";

export type CandidateApplicationDisplay = {
  primary: string;
  secondary?: string;
  isLegacy?: boolean;
};

type CandidateApplicationSource = {
  appliedRole?: string | null;
  applications?: Array<{ job?: { title: string }; stage?: string }>;
  applicationMatchSummary?: Pick<
    CandidateListMatchSummary,
    "activeApplicationCount"
  >;
  _count?: { applications: number };
};

export function getApplicationCount(candidate: CandidateApplicationSource) {
  if (candidate.applicationMatchSummary?.activeApplicationCount != null) {
    return candidate.applicationMatchSummary.activeApplicationCount;
  }

  if (candidate._count?.applications != null) {
    return candidate._count.applications;
  }

  return candidate.applications?.length ?? 0;
}

export function getCandidateApplicationDisplay(
  candidate: CandidateApplicationSource
): CandidateApplicationDisplay {
  const applicationCount = getApplicationCount(candidate);

  if (applicationCount > 0) {
    if (applicationCount === 1) {
      const jobTitle = candidate.applications?.[0]?.job?.title;
      if (jobTitle) {
        return { primary: jobTitle };
      }
    }

    return {
      primary: `${applicationCount} applications`,
    };
  }

  const legacyRole = candidate.appliedRole?.trim();
  if (legacyRole) {
    return {
      primary: "Talent pool",
      secondary: `Legacy role: ${legacyRole}`,
      isLegacy: true,
    };
  }

  return { primary: "Talent pool" };
}

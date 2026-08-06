import type { Candidate, CandidateStage, Prisma } from "@prisma/client";

export type { CandidateStage };

export const CANDIDATE_STAGES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const satisfies readonly CandidateStage[];

export const CANDIDATE_SOURCES = [
  "LinkedIn",
  "Indeed",
  "Referral",
  "Careers page",
  "Recruitment agency",
  "Other",
] as const;

export type CandidateSource = (typeof CANDIDATE_SOURCES)[number];

export type CandidateListMatchSummary = {
  activeApplicationCount: number;
  analysedApplicationCount: number;
  hasAnalysedApplications: boolean;
  singleApplicationMatch?: {
    jobTitle: string;
    matchScore: number;
    recommendation: string;
  };
};

export type CandidateWithMeta = Candidate & {
  _count?: { applications: number; documents: number };
  applicationMatchSummary?: CandidateListMatchSummary;
  applications?: Array<{
    id: string;
    jobId: string;
    stage: string;
    appliedAt: string | Date;
    aiScore?: number | null;
    jobMatchScore?: number | null;
    jobMatchRecommendation?: string | null;
    job: { id: string; title: string; status?: string };
  }>;
  documents?: Array<{
    id: string;
    fileName: string;
    storageKey: string;
    storageUrl: string | null;
    mimeType: string;
    uploadedAt: Date;
  }>;
  createdBy?: { id: string; firstName: string; lastName: string } | null;
};

export type CandidateInsert = {
  fullName: string;
  email: string;
  appliedRole?: string;
  currentStage: CandidateStage;
  phone?: string;
  location?: string;
  currentJobTitle?: string;
  company?: string;
  employmentType?: string;
  salaryExpectation?: string;
  yearsOfExperience?: number;
  source?: string;
  skills?: string[];
  summary?: string;
  recruiterNotes?: string;
};

export type CandidateUpdate = Partial<
  Omit<CandidateInsert, "fullName"> & { fullName?: string }
>;

export type CandidateListFilters = {
  search?: string;
  stage?: CandidateStage;
  appliedRole?: string;
  source?: string;
  page?: number;
  limit?: number;
};

export type CandidateStats = {
  total: number;
  recentlyAdded: number;
  byStage: Record<CandidateStage, number>;
  bySource: Array<{ source: string; count: number }>;
  recentCandidates: CandidateWithMeta[];
  hiredCount: number;
};

export function candidateFullName(c: Pick<Candidate, "firstName" | "lastName">) {
  return `${c.firstName} ${c.lastName}`.trim();
}

export function formatLocation(c: Pick<Candidate, "city" | "country">) {
  return [c.city, c.country].filter(Boolean).join(", ");
}

export type CandidateCreateData = Prisma.CandidateCreateInput;

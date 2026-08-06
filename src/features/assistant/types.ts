export type RetrievedCandidate = {
  id: string;
  firstName: string;
  lastName: string;
  currentJobTitle: string | null;
  yearsOfExperience: number | null;
  skills: string[];
  currentStage: string;
  summary: string | null;
  salaryExpectation: string | null;
  applications: Array<{
    id: string;
    stage: string;
    jobTitle: string;
    aiScore: number | null;
  }>;
  jobMatches: Array<{
    jobTitle: string | null;
    matchScore: number;
    recommendation: string;
    summary: string | null;
  }>;
  interviews: Array<{
    id: string;
    title: string;
    status: string;
    scheduledAt: string;
    scheduledAtLocal: string;
    rating: number | null;
    notes: string | null;
    feedbackSummary: string | null;
  }>;
  notes: Array<{
    id: string;
    excerpt: string;
    authorName: string;
  }>;
};

export type RetrievedJob = {
  id: string;
  title: string;
  department: string | null;
  requiredSkills: string[];
  status: string;
};

export type RecruitmentRetrievalResult = {
  hasData: boolean;
  candidateCount: number;
  jobCount: number;
  candidates: RetrievedCandidate[];
  jobs: RetrievedJob[];
  contextText: string;
  allowedCandidateIds: Set<string>;
};

export type AssistantCandidateCard = {
  id: string;
  name: string;
  role: string | null;
  experience: string | null;
  skills: string[];
  stage: string | null;
  matchScore: number | null;
  highlight: string | null;
};

export type AssistantSource = {
  type: string;
  label: string;
  entityId?: string;
};

export type AssistantAction = {
  label: string;
  href: string;
};

export type AssistantChatResponse = {
  answer: string;
  candidates: AssistantCandidateCard[];
  sources: AssistantSource[];
  suggestedActions: AssistantAction[];
  followUpSuggestions: string[];
  noEvidence: boolean;
};

export type AssistantChatMessage = {
  role: "user" | "assistant";
  content: string;
};

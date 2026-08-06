import type {
  AssistantAction,
  AssistantCandidateCard,
  AssistantChatResponse,
  RetrievedCandidate,
} from "@/features/assistant/types";
import type { RecruitmentAssistantResult } from "@/lib/validations/assistant";

const NO_EVIDENCE_MESSAGE =
  "I couldn't find evidence for that in your organisation.";

function bestMatchScore(candidate: RetrievedCandidate): number | null {
  const scores = [
    ...candidate.jobMatches.map((match) => match.matchScore),
    ...candidate.applications
      .map((application) => application.aiScore)
      .filter((score): score is number => score != null)
      .map((score) => Math.round(score)),
  ];
  return scores.length > 0 ? Math.max(...scores) : null;
}

function enrichCandidateCard(
  card: RecruitmentAssistantResult["candidates"][number],
  retrieved: RetrievedCandidate[]
): AssistantCandidateCard {
  const record = retrieved.find((entry) => entry.id === card.id);
  if (!record) {
    return {
      id: card.id,
      name: card.name,
      role: card.role ?? null,
      experience: card.experience ?? null,
      skills: card.skills,
      stage: card.stage ?? null,
      matchScore: card.matchScore ?? null,
      highlight: card.highlight ?? null,
    };
  }

  return {
    id: card.id,
    name: card.name || `${record.firstName} ${record.lastName}`.trim(),
    role: card.role ?? record.currentJobTitle ?? null,
    experience:
      card.experience ??
      (record.yearsOfExperience != null
        ? `${record.yearsOfExperience} years`
        : null),
    skills:
      card.skills.length > 0 ? card.skills.slice(0, 6) : record.skills.slice(0, 6),
    stage: card.stage ?? record.currentStage ?? null,
    matchScore: card.matchScore ?? bestMatchScore(record),
    highlight: card.highlight ?? null,
  };
}

export function buildSuggestedActionHref(
  action: RecruitmentAssistantResult["suggestedActions"][number],
  allowedCandidateIds: Set<string>
): string | null {
  const candidateId =
    action.candidateId && allowedCandidateIds.has(action.candidateId)
      ? action.candidateId
      : undefined;
  const candidateIds = (action.candidateIds ?? []).filter((id) =>
    allowedCandidateIds.has(id)
  );

  switch (action.type) {
    case "open_profile":
      return candidateId ? `/candidates/${candidateId}` : null;
    case "view_applications":
      return candidateId ? `/candidates/${candidateId}` : null;
    case "generate_email":
      return candidateId ? `/candidates/${candidateId}` : null;
    case "schedule_interview":
      return "/calendar";
    case "move_shortlist":
      return "/pipeline";
    case "compare_candidates": {
      if (candidateIds.length >= 2 && action.jobId) {
        return `/jobs/${action.jobId}/compare?candidateIds=${candidateIds.join(",")}`;
      }
      if (candidateIds.length >= 2) {
        return `/candidates`;
      }
      return null;
    }
    default:
      return null;
  }
}

export function sanitizeAssistantResponse(
  raw: RecruitmentAssistantResult,
  allowedCandidateIds: Set<string>,
  retrievedCandidates: RetrievedCandidate[]
): AssistantChatResponse {
  const candidates = raw.candidates
    .filter((candidate) => allowedCandidateIds.has(candidate.id))
    .slice(0, 8)
    .map((candidate) => enrichCandidateCard(candidate, retrievedCandidates));

  const suggestedActions: AssistantAction[] = raw.suggestedActions
    .map((action) => {
      const href = buildSuggestedActionHref(action, allowedCandidateIds);
      if (!href) return null;
      return { label: action.label, href };
    })
    .filter((action): action is AssistantAction => action != null)
    .slice(0, 4);

  if (raw.noEvidence) {
    return {
      answer: NO_EVIDENCE_MESSAGE,
      candidates: [],
      sources: raw.sources.slice(0, 8),
      suggestedActions,
      followUpSuggestions: raw.followUpSuggestions.slice(0, 4),
      noEvidence: true,
    };
  }

  return {
    answer: raw.answer,
    candidates,
    sources: raw.sources.slice(0, 8),
    suggestedActions,
    followUpSuggestions: raw.followUpSuggestions.slice(0, 4),
    noEvidence: false,
  };
}

export function buildEmptyOrganisationResponse(): AssistantChatResponse {
  return {
    answer:
      "Your organisation doesn't have enough recruitment data yet.\n\nAdd candidates and jobs to start asking questions.",
    candidates: [],
    sources: [],
    suggestedActions: [
      { label: "Add candidates", href: "/candidates" },
      { label: "Create a job", href: "/jobs" },
    ],
    followUpSuggestions: [],
    noEvidence: true,
  };
}

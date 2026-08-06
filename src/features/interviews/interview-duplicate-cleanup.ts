export type InterviewDuplicateCandidate = {
  id: string;
  applicationId: string;
  title: string;
  type: string;
  status: string;
  scheduledAt: Date | string;
  duration: number;
  location: string | null;
  meetingUrl: string | null;
  notes: string | null;
  assigneeId: string | null;
  createdById: string;
  createdAt: Date | string;
  updatedAt: Date | string;
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim();
}

function normalizeInstant(value: Date | string): number {
  return new Date(value).getTime();
}

export function areLikelyAccidentalInterviewDuplicates(
  left: InterviewDuplicateCandidate,
  right: InterviewDuplicateCandidate
): boolean {
  if (left.id === right.id) {
    return false;
  }

  if (left.applicationId !== right.applicationId) {
    return false;
  }

  if (left.type !== right.type || left.status !== right.status) {
    return false;
  }

  if (normalizeInstant(left.scheduledAt) !== normalizeInstant(right.scheduledAt)) {
    return false;
  }

  if (left.duration !== right.duration) {
    return false;
  }

  if ((left.assigneeId ?? null) !== (right.assigneeId ?? null)) {
    return false;
  }

  if (normalizeText(left.location) !== normalizeText(right.location)) {
    return false;
  }

  if (normalizeText(left.meetingUrl) !== normalizeText(right.meetingUrl)) {
    return false;
  }

  if (normalizeText(left.notes) !== normalizeText(right.notes)) {
    return false;
  }

  if (normalizeText(left.title) !== normalizeText(right.title)) {
    return false;
  }

  return true;
}

export function selectInterviewDuplicateToRemove(
  interviews: InterviewDuplicateCandidate[]
): InterviewDuplicateCandidate | null {
  if (interviews.length < 2) {
    return null;
  }

  const sorted = [...interviews].sort(
    (left, right) =>
      normalizeInstant(left.createdAt) - normalizeInstant(right.createdAt)
  );

  const keeper = sorted[0]!;

  for (const candidate of sorted.slice(1)) {
    if (!areLikelyAccidentalInterviewDuplicates(keeper, candidate)) {
      return null;
    }
  }

  return sorted[sorted.length - 1]!;
}

export function groupLikelyAccidentalInterviewDuplicates(
  interviews: InterviewDuplicateCandidate[]
): InterviewDuplicateCandidate[][] {
  const groups: InterviewDuplicateCandidate[][] = [];
  const visited = new Set<string>();

  for (const interview of interviews) {
    if (visited.has(interview.id)) {
      continue;
    }

    const group = interviews.filter(
      (candidate) =>
        !visited.has(candidate.id) &&
        areLikelyAccidentalInterviewDuplicates(interview, candidate)
    );

    if (group.length < 2) {
      continue;
    }

    for (const member of group) {
      visited.add(member.id);
    }

    groups.push(group);
  }

  return groups;
}

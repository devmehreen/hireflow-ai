export function dedupeInterviewsById<T extends { id: string }>(
  interviews: T[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const interview of interviews) {
    if (seen.has(interview.id)) {
      continue;
    }
    seen.add(interview.id);
    result.push(interview);
  }

  return result;
}

export function mergeInterviewsById<T extends { id: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const byId = new Map<string, T>();

  for (const interview of existing) {
    byId.set(interview.id, interview);
  }

  for (const interview of incoming) {
    byId.set(interview.id, interview);
  }

  return Array.from(byId.values());
}

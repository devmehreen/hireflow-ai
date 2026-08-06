export function interviewScheduleSummaryQueryKey(
  userId?: string | null,
  organisationId?: string | null
) {
  return [
    "interview-schedule-summary",
    userId ?? "anonymous",
    organisationId ?? "none",
  ] as const;
}

export function interviewsListQueryKey(
  from?: string,
  to?: string,
  userId?: string | null,
  organisationId?: string | null
) {
  return [
    "interviews",
    from ?? "none",
    to ?? "none",
    userId ?? "anonymous",
    organisationId ?? "none",
  ] as const;
}

export function invalidateInterviewQueries(
  queryClient: {
    invalidateQueries: (options: { queryKey: readonly string[] }) => void;
  },
  userId?: string | null,
  organisationId?: string | null
) {
  queryClient.invalidateQueries({ queryKey: ["interviews"] });
  queryClient.invalidateQueries({ queryKey: ["interview-schedule-summary"] });
  queryClient.invalidateQueries({
    queryKey: interviewScheduleSummaryQueryKey(userId, organisationId),
  });
  queryClient.invalidateQueries({
    queryKey: interviewsListQueryKey(undefined, undefined, userId, organisationId),
  });
}

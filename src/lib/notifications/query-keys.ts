export function notificationsQueryKey(
  userId?: string | null,
  organisationId?: string | null
) {
  return ["notifications", userId ?? "anonymous", organisationId ?? "none"] as const;
}

export function invalidateNotifications(
  queryClient: {
    invalidateQueries: (options: { queryKey: readonly string[] }) => void;
  },
  userId?: string | null,
  organisationId?: string | null
) {
  if (userId && organisationId) {
    queryClient.invalidateQueries({
      queryKey: notificationsQueryKey(userId, organisationId),
    });
    return;
  }

  queryClient.invalidateQueries({ queryKey: ["notifications"] });
}

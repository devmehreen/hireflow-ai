export function dedupeNotificationsById<T extends { id: string }>(
  notifications: T[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const notification of notifications) {
    if (seen.has(notification.id)) {
      continue;
    }
    seen.add(notification.id);
    result.push(notification);
  }

  return result;
}

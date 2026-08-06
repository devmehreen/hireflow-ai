export function shouldIgnoreScheduleSubmit(
  isSubmitting: boolean,
  isPending: boolean,
  mutateAlreadyCalled: boolean
): boolean {
  return isSubmitting || isPending || mutateAlreadyCalled;
}

export function resolveSubmissionRequestId(existingRequestId: string | null): {
  requestId: string;
  created: boolean;
} {
  if (existingRequestId) {
    return { requestId: existingRequestId, created: false };
  }

  return { requestId: crypto.randomUUID(), created: true };
}

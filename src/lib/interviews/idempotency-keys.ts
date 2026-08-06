export function buildInterviewCreateIdempotencyKey(
  organisationId: string,
  requestId: string
): string {
  return `${organisationId}:${requestId}`;
}

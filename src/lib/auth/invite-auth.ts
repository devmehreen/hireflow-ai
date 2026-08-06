export function normalizeInviteEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function inviteEmailsMatch(
  left: string,
  right: string
): boolean {
  return normalizeInviteEmail(left) === normalizeInviteEmail(right);
}

export function buildInvitePagePath(token: string): string {
  return `/invite/${encodeURIComponent(token)}`;
}

export function extractInviteTokenFromPath(path: string): string | null {
  const match = path.match(/^\/invite\/([^/?#]+)/);
  return match?.[1] ?? null;
}

export function buildInviteLoginUrl(token: string, email: string): string {
  const params = new URLSearchParams({
    email: normalizeInviteEmail(email),
    callbackUrl: buildInvitePagePath(token),
  });
  return `/login?${params.toString()}`;
}

export function buildInviteRegisterUrl(token: string): string {
  const params = new URLSearchParams({
    invite: token,
  });
  return `/register?${params.toString()}`;
}

export function isInviteCallbackUrl(callbackUrl: string | null | undefined): boolean {
  return Boolean(callbackUrl && callbackUrl.startsWith("/invite/"));
}

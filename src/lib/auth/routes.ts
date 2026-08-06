export const AUTH_ROUTE_PREFIXES = [
  "/login",
  "/register",
  "/signin",
  "/signup",
  "/forgot-password",
  "/reset-password",
] as const;

export const PROTECTED_ROUTE_PREFIXES = [
  "/dashboard",
  "/jobs",
  "/candidates",
  "/assistant",
  "/pipeline",
  "/calendar",
  "/analytics",
  "/team",
  "/settings",
  "/admin",
] as const;

const AUTH_ROUTE_ALIASES: Record<string, string> = {
  "/signin": "/login",
  "/signup": "/register",
};

export function resolveAuthRouteAlias(pathname: string): string | null {
  return AUTH_ROUTE_ALIASES[pathname] ?? null;
}

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTE_PREFIXES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export function resolveAuthenticatedDestination(
  callbackUrl: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (callbackUrl?.startsWith("/") && !isAuthRoute(callbackUrl)) {
    return callbackUrl;
  }

  return fallback;
}

export function resolveUnauthenticatedLoginUrl(
  pathname: string,
  origin: string
): URL {
  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("callbackUrl", pathname);
  return loginUrl;
}

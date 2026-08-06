import {
  isAuthRoute,
  isProtectedRoute,
  resolveAuthRouteAlias,
  resolveAuthenticatedDestination,
  resolveUnauthenticatedLoginUrl,
} from "@/lib/auth/routes";

describe("auth routes", () => {
  it("maps sign-in aliases to canonical login route", () => {
    expect(resolveAuthRouteAlias("/signin")).toBe("/login");
    expect(resolveAuthRouteAlias("/signup")).toBe("/register");
    expect(resolveAuthRouteAlias("/login")).toBeNull();
  });

  it("treats auth routes as guest-only entry points", () => {
    expect(isAuthRoute("/login")).toBe(true);
    expect(isAuthRoute("/register")).toBe(true);
    expect(isAuthRoute("/signin")).toBe(true);
    expect(isAuthRoute("/signup")).toBe(true);
    expect(isAuthRoute("/dashboard")).toBe(false);
  });

  it("treats app routes as protected", () => {
    expect(isProtectedRoute("/dashboard")).toBe(true);
    expect(isProtectedRoute("/candidates/abc")).toBe(true);
    expect(isProtectedRoute("/login")).toBe(false);
  });

  it("redirects authenticated users to dashboard by default", () => {
    expect(resolveAuthenticatedDestination(null)).toBe("/dashboard");
    expect(resolveAuthenticatedDestination(undefined)).toBe("/dashboard");
  });

  it("preserves safe callback URLs for authenticated redirects", () => {
    expect(resolveAuthenticatedDestination("/candidates/abc")).toBe(
      "/candidates/abc"
    );
  });

  it("ignores auth callback URLs to avoid redirect loops", () => {
    expect(resolveAuthenticatedDestination("/login")).toBe("/dashboard");
    expect(resolveAuthenticatedDestination("/register")).toBe("/dashboard");
    expect(resolveAuthenticatedDestination("/signin")).toBe("/dashboard");
  });

  it("builds login URLs with callback parameters for protected routes", () => {
    const loginUrl = resolveUnauthenticatedLoginUrl(
      "/dashboard",
      "http://localhost:3000"
    );

    expect(loginUrl.pathname).toBe("/login");
    expect(loginUrl.searchParams.get("callbackUrl")).toBe("/dashboard");
  });
});

describe("authenticated auth-page access", () => {
  it("should redirect authenticated users away from login routes", () => {
    const authenticatedOnLogin = isAuthRoute("/login");
    const destination = resolveAuthenticatedDestination(null);

    expect(authenticatedOnLogin).toBe(true);
    expect(destination).toBe("/dashboard");
  });

  it("should redirect authenticated users away from register routes", () => {
    expect(isAuthRoute("/register")).toBe(true);
    expect(resolveAuthenticatedDestination(null)).not.toBe("/register");
  });
});

describe("signed-out access", () => {
  it("allows unauthenticated users to reach login", () => {
    expect(isProtectedRoute("/login")).toBe(false);
    expect(isAuthRoute("/login")).toBe(true);
  });

  it("blocks unauthenticated users from protected routes via login redirect", () => {
    const loginUrl = resolveUnauthenticatedLoginUrl(
      "/settings",
      "https://app.example.com"
    );

    expect(isProtectedRoute("/settings")).toBe(true);
    expect(loginUrl.toString()).toContain("/login?callbackUrl=%2Fsettings");
  });
});

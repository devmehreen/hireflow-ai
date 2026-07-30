import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const protectedPrefixes = [
  "/dashboard",
  "/jobs",
  "/candidates",
  "/pipeline",
  "/calendar",
  "/analytics",
  "/team",
  "/settings",
  "/admin",
];

const authRoutes = ["/login", "/register", "/forgot-password", "/reset-password"];

function isProtectedRoute(pathname: string): boolean {
  return protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAuthRoute(pathname: string): boolean {
  return authRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const secret = process.env.NEXTAUTH_SECRET;

  const token = secret
    ? await getToken({ req, secret })
    : null;

  if (isAuthRoute(pathname)) {
    if (token) {
      const callbackUrl = req.nextUrl.searchParams.get("callbackUrl");
      const destination = callbackUrl?.startsWith("/") ? callbackUrl : "/dashboard";
      return NextResponse.redirect(new URL(destination, req.url));
    }
    return NextResponse.next();
  }

  if (isProtectedRoute(pathname) && !token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/jobs/:path*",
    "/candidates",
    "/candidates/:path*",
    "/pipeline/:path*",
    "/calendar/:path*",
    "/analytics/:path*",
    "/team/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ],
};

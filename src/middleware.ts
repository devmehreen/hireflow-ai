import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  isAuthRoute,
  isProtectedRoute,
  resolveAuthRouteAlias,
  resolveAuthenticatedDestination,
  resolveUnauthenticatedLoginUrl,
} from "@/lib/auth/routes";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const alias = resolveAuthRouteAlias(pathname);

  if (alias) {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = alias;
    return NextResponse.redirect(redirectUrl);
  }

  const secret = process.env.NEXTAUTH_SECRET;
  const token = secret ? await getToken({ req, secret }) : null;

  if (isAuthRoute(pathname)) {
    if (token) {
      const destination = resolveAuthenticatedDestination(
        req.nextUrl.searchParams.get("callbackUrl")
      );
      return NextResponse.redirect(new URL(destination, req.url));
    }
    return NextResponse.next();
  }

  if (isProtectedRoute(pathname) && !token) {
    return NextResponse.redirect(resolveUnauthenticatedLoginUrl(pathname, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/jobs/:path*",
    "/candidates",
    "/candidates/:path*",
    "/assistant/:path*",
    "/pipeline/:path*",
    "/calendar/:path*",
    "/analytics/:path*",
    "/team/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/signin",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ],
};

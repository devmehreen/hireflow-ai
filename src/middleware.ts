import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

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

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const isAuthenticated = !!req.nextauth.token;

    if (isAuthenticated && isAuthRoute(pathname)) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;

        if (isProtectedRoute(pathname)) {
          return !!token;
        }

        return true;
      },
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/jobs/:path*",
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

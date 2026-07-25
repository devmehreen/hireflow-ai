import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import type { Session } from "next-auth";

type AuthSuccess = { session: Session; error?: never };
type AuthFailure = { session?: never; error: NextResponse };
export type AuthResult = AuthSuccess | AuthFailure;

export async function requireApiAuth(): Promise<AuthResult> {
  const session = await getSession();
  if (!session?.user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { session };
}

export async function requireApiPermission(
  permission: Permission
): Promise<AuthResult> {
  const auth = await requireApiAuth();
  if (auth.error) return auth;

  if (!hasPermission(auth.session.user.role, permission)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { session: auth.session };
}

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login");
  }
  return session;
}

export async function requirePermission(permission: Permission) {
  const session = await requireAuth();
  if (!hasPermission(session.user.role, permission)) {
    redirect("/dashboard?error=unauthorized");
  }
  return session;
}

export async function getCurrentUser() {
  const session = await requireAuth();
  return session.user;
}

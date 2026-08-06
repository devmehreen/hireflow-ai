"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/use-permissions";
import type { Permission } from "@/lib/auth/permissions";

interface RequirePermissionProps {
  permission: Permission;
  children: ReactNode;
  redirectTo?: string;
}

export function RequirePermission({
  permission,
  children,
  redirectTo = "/dashboard?error=unauthorized",
}: RequirePermissionProps) {
  const { can, isAuthenticated } = usePermissions();
  const router = useRouter();
  const allowed = can(permission);

  useEffect(() => {
    if (isAuthenticated && !allowed) {
      router.replace(redirectTo);
    }
  }, [allowed, isAuthenticated, redirectTo, router]);

  if (!isAuthenticated || !allowed) {
    return null;
  }

  return <>{children}</>;
}

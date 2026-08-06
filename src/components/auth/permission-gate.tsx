"use client";

import type { ReactNode } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import type { Permission } from "@/lib/auth/permissions";
import type { RoleCapability } from "@/lib/auth/roles";

interface PermissionGateProps {
  permission?: Permission;
  capability?: RoleCapability;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate({
  permission,
  capability,
  children,
  fallback = null,
}: PermissionGateProps) {
  const { can, hasCapability: canDo } = usePermissions();

  const allowed = permission
    ? can(permission)
    : capability
      ? canDo(capability)
      : false;

  return allowed ? <>{children}</> : <>{fallback}</>;
}

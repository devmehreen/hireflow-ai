"use client";

import { useSession } from "next-auth/react";
import { UserRole } from "@prisma/client";
import {
  hasCapability,
  type RoleCapability,
} from "@/lib/auth/roles";
import {
  hasPermission,
  type Permission,
} from "@/lib/auth/permissions";

export function usePermissions() {
  const { data: session } = useSession();
  const role = session?.user?.role;

  return {
    role,
    isAuthenticated: Boolean(session?.user),
    can: (permission: Permission) =>
      role ? hasPermission(role, permission) : false,
    hasCapability: (capability: RoleCapability) =>
      role ? hasCapability(role, capability) : false,
    isReadOnly: role === UserRole.VIEWER,
  };
}

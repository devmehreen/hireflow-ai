"use client";

import { UserRole } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { ROLE_BADGE_CLASSES, getRoleDefinition } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

interface RoleBadgeProps {
  role: UserRole;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const definition = getRoleDefinition(role);

  return (
    <Badge
      variant="outline"
      className={cn(ROLE_BADGE_CLASSES[definition.color], className)}
    >
      {definition.label}
    </Badge>
  );
}

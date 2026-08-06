"use client";

import { Check, X } from "lucide-react";
import { UserRole } from "@prisma/client";
import {
  getRoleDefinition,
  getRolePermissionSummary,
} from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

interface RolePermissionSummaryProps {
  role: UserRole;
  className?: string;
}

function SummaryList({
  items,
  allowed,
}: {
  items: Array<{ label: string; allowed: boolean }>;
  allowed: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-start gap-2">
          {allowed ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
          ) : (
            <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <span
            className={cn(
              allowed ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {item.label}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function RolePermissionSummary({
  role,
  className,
}: RolePermissionSummaryProps) {
  const definition = getRoleDefinition(role);
  const { granted, denied } = getRolePermissionSummary(role);

  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <p className="font-medium">{definition.label}</p>
        <p className="text-sm text-muted-foreground">{definition.description}</p>
      </div>

      <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-sm">
        <SummaryList items={granted} allowed />
        {granted.length > 0 && denied.length > 0 ? (
          <div className="border-t border-border/40 pt-3">
            <SummaryList items={denied} allowed={false} />
          </div>
        ) : (
          <SummaryList items={denied} allowed={false} />
        )}
      </div>
    </div>
  );
}

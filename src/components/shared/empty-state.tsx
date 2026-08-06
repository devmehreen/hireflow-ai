import { type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateAction {
  label: string;
  onClick?: () => void;
  href?: string;
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: EmptyStateAction;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 px-6 text-center",
        compact ? "py-8" : "py-14",
        className
      )}
    >
      <div
        className={cn(
          "mb-3 flex items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20",
          compact ? "h-11 w-11" : "mb-4 h-14 w-14"
        )}
        aria-hidden
      >
        <Icon className={cn("text-primary", compact ? "h-5 w-5" : "h-7 w-7")} />
      </div>
      <h3 className={cn("font-semibold tracking-tight", compact ? "text-sm" : "text-base")}>
        {title}
      </h3>
      <p
        className={cn(
          "mt-1.5 max-w-sm leading-relaxed text-muted-foreground",
          compact ? "text-xs" : "text-sm"
        )}
      >
        {description}
      </p>
      {action && (
        <Button
          className={cn(compact ? "mt-4" : "mt-5")}
          size={compact ? "sm" : "default"}
          onClick={action.onClick}
          asChild={Boolean(action.href)}
        >
          {action.href ? <Link href={action.href}>{action.label}</Link> : action.label}
        </Button>
      )}
    </div>
  );
}

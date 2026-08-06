import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface JobMatchInfoCardProps {
  title: string;
  children: ReactNode;
  className?: string;
  id?: string;
}

export function JobMatchInfoCard({
  title,
  children,
  className,
  id,
}: JobMatchInfoCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-heading` : undefined}
      className={cn(
        "rounded-2xl border border-border/50 bg-card/80 p-5 shadow-soft transition-shadow hover:shadow-md",
        className
      )}
    >
      <h4
        id={id ? `${id}-heading` : undefined}
        className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {title}
      </h4>
      {children}
    </section>
  );
}

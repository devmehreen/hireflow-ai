import type { JobMatchScoreBreakdown } from "@/lib/validations/job-match";
import { cn } from "@/lib/utils";

const BREAKDOWN_LABELS: Record<keyof JobMatchScoreBreakdown, string> = {
  skills: "Skills",
  experience: "Experience",
  education: "Education",
  niceToHave: "Nice-to-have",
  overall: "Overall",
};

interface JobMatchScoreBreakdownProps {
  breakdown: JobMatchScoreBreakdown;
  className?: string;
}

export function JobMatchScoreBreakdown({
  breakdown,
  className,
}: JobMatchScoreBreakdownProps) {
  const entries = (
    Object.keys(BREAKDOWN_LABELS) as Array<keyof JobMatchScoreBreakdown>
  ).map((key) => ({
    key,
    label: BREAKDOWN_LABELS[key],
    ...breakdown[key],
  }));

  return (
    <div
      className={cn(
        "space-y-4 rounded-2xl border border-border/40 bg-card/60 p-5 shadow-soft",
        className
      )}
      aria-label="Score breakdown"
    >
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Score breakdown
      </h4>
      <div className="space-y-4">
        {entries.map(({ key, label, score, max }) => {
          const pct = max > 0 ? Math.round((score / max) * 100) : 0;
          const isOverall = key === "overall";

          return (
            <div key={key} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span
                  className={cn(
                    "font-medium",
                    isOverall ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {label}
                </span>
                <div className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <span className="text-xs text-muted-foreground">{pct}%</span>
                  <span className={cn("font-semibold", isOverall && "text-primary")}>
                    {score}
                    <span className="font-normal text-muted-foreground"> / {max}</span>
                  </span>
                </div>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted/80"
                role="progressbar"
                aria-valuenow={score}
                aria-valuemin={0}
                aria-valuemax={max}
                aria-label={`${label}: ${score} of ${max}`}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-700 ease-out",
                    isOverall ? "bg-primary" : "bg-primary/60"
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

import { Badge } from "@/components/ui/badge";
import { getScoreBadgeVariant, cn } from "@/lib/utils";

interface ScoreBadgeProps {
  score: number;
  showLabel?: boolean;
  className?: string;
}

export function ScoreBadge({
  score,
  showLabel = true,
  className,
}: ScoreBadgeProps) {
  const variant = getScoreBadgeVariant(score);
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  return (
    <Badge
      variant={variant}
      className={cn("tabular-nums font-semibold", className)}
    >
      {clampedScore}
      {showLabel && <span className="ml-0.5 font-normal opacity-80">/100</span>}
    </Badge>
  );
}

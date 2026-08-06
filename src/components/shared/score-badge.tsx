import { Badge } from "@/components/ui/badge";
import { getScoreColour } from "@/lib/score-colours";
import { cn } from "@/lib/utils";

interface ScoreBadgeProps {
  score?: number | null;
  showLabel?: boolean;
  showMatchLabel?: boolean;
  className?: string;
}

export function ScoreBadge({
  score = null,
  showLabel = true,
  showMatchLabel = false,
  className,
}: ScoreBadgeProps) {
  const colours = getScoreColour(score);
  const hasScore = score != null && !Number.isNaN(score);

  if (!hasScore) {
    return (
      <Badge
        variant="outline"
        className={cn("border font-normal", colours.badge, className)}
      >
        {colours.label}
      </Badge>
    );
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  return (
    <Badge
      variant="outline"
      className={cn("border tabular-nums font-semibold", colours.badge, className)}
      title={colours.label}
    >
      {clampedScore}
      {showLabel && <span className="ml-0.5 font-normal opacity-80">/100</span>}
      {showMatchLabel && (
        <span className="ml-1.5 font-normal opacity-90">{colours.label}</span>
      )}
    </Badge>
  );
}

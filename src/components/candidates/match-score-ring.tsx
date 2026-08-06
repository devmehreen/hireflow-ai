"use client";

import { cn } from "@/lib/utils";
import { getScoreColour } from "@/lib/score-colours";

interface MatchScoreRingProps {
  score?: number | null;
  size?: number;
  strokeWidth?: number;
  className?: string;
  showLabel?: boolean;
}

export function MatchScoreRing({
  score = null,
  size = 120,
  strokeWidth = 8,
  className,
  showLabel = true,
}: MatchScoreRingProps) {
  const colours = getScoreColour(score);
  const hasScore = score != null && !Number.isNaN(score);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = hasScore ? Math.max(0, Math.min(100, score)) : 0;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        hasScore ? `${Math.round(score)} percent match` : colours.label
      }
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={colours.ringTrack}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={hasScore ? offset : circumference}
          className={cn(colours.ringStroke, hasScore && "transition-all duration-700 ease-out")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-1 text-center">
        {hasScore ? (
          <>
            <span
              className={cn(
                "font-bold tabular-nums tracking-tight",
                size <= 48 ? "text-xs" : size <= 72 ? "text-lg" : size <= 120 ? "text-3xl" : "text-4xl",
                colours.text
              )}
            >
              {Math.round(score)}
            </span>
            {size > 48 && showLabel && (
              <span className="text-[11px] font-medium text-muted-foreground">% match</span>
            )}
          </>
        ) : (
          size <= 48 ? (
            <span className={cn("text-[10px] font-medium leading-tight", colours.text)}>
              —
            </span>
          ) : (
            <span className={cn("text-[11px] font-medium leading-tight", colours.text)}>
              Not analysed
            </span>
          )
        )}
      </div>
    </div>
  );
}

export function getMatchScoreTextClass(score: number): string {
  return getScoreColour(score).text;
}

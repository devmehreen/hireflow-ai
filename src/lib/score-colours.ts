export type ScoreTier =
  | "excellent"
  | "strong"
  | "good"
  | "moderate"
  | "weak"
  | "none";

export type ScoreColourStyles = {
  tier: ScoreTier;
  label: string;
  ringStroke: string;
  ringTrack: string;
  text: string;
  badge: string;
};

const SCORE_COLOUR_STYLES: Record<ScoreTier, ScoreColourStyles> = {
  excellent: {
    tier: "excellent",
    label: "Excellent match",
    ringStroke: "stroke-[#22C55E]",
    ringTrack: "stroke-[#22C55E]/15",
    text: "text-[#22C55E] dark:text-[#4ADE80]",
    badge:
      "border-[#22C55E]/30 bg-[#22C55E]/12 text-[#22C55E] dark:border-[#22C55E]/35 dark:bg-[#22C55E]/15 dark:text-[#4ADE80]",
  },
  strong: {
    tier: "strong",
    label: "Strong match",
    ringStroke: "stroke-[#3B82F6]",
    ringTrack: "stroke-[#3B82F6]/15",
    text: "text-[#3B82F6] dark:text-[#60A5FA]",
    badge:
      "border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#60A5FA]",
  },
  good: {
    tier: "good",
    label: "Good match",
    ringStroke: "stroke-[#F59E0B]",
    ringTrack: "stroke-[#F59E0B]/15",
    text: "text-[#F59E0B] dark:text-[#FBBF24]",
    badge:
      "border-[#F59E0B]/30 bg-[#F59E0B]/12 text-[#F59E0B] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24]",
  },
  moderate: {
    tier: "moderate",
    label: "Moderate match",
    ringStroke: "stroke-[#F97316]",
    ringTrack: "stroke-[#F97316]/15",
    text: "text-[#F97316] dark:text-[#FB923C]",
    badge:
      "border-[#F97316]/30 bg-[#F97316]/12 text-[#F97316] dark:border-[#F97316]/35 dark:bg-[#F97316]/15 dark:text-[#FB923C]",
  },
  weak: {
    tier: "weak",
    label: "Weak match",
    ringStroke: "stroke-[#EF4444]",
    ringTrack: "stroke-[#EF4444]/15",
    text: "text-[#EF4444] dark:text-[#F87171]",
    badge:
      "border-[#EF4444]/30 bg-[#EF4444]/12 text-[#EF4444] dark:border-[#EF4444]/35 dark:bg-[#EF4444]/15 dark:text-[#F87171]",
  },
  none: {
    tier: "none",
    label: "Not analysed",
    ringStroke: "stroke-muted-foreground/25",
    ringTrack: "stroke-muted/40",
    text: "text-muted-foreground",
    badge: "border-border/80 bg-muted/50 text-muted-foreground dark:bg-muted/30",
  },
};

export function getScoreTier(score?: number | null): ScoreTier {
  if (score == null || Number.isNaN(score)) {
    return "none";
  }

  const value = Math.max(0, Math.min(100, score));

  if (value >= 90) return "excellent";
  if (value >= 75) return "strong";
  if (value >= 60) return "good";
  if (value >= 40) return "moderate";
  return "weak";
}

export function getScoreColour(score?: number | null): ScoreColourStyles {
  return SCORE_COLOUR_STYLES[getScoreTier(score)];
}

/** @deprecated Use getScoreColour().badge via ScoreBadge instead. */
export function getScoreBadgeVariant(
  score: number
): "success" | "warning" | "destructive" {
  const tier = getScoreTier(score);
  if (tier === "excellent" || tier === "strong") return "success";
  if (tier === "good" || tier === "moderate") return "warning";
  return "destructive";
}

/** @deprecated Use getScoreColour().text instead. */
export function getScoreTextClass(score: number): string {
  return getScoreColour(score).text;
}

export function getMatchScoreTier(
  score: number
): "green" | "blue" | "amber" | "orange" | "red" {
  const tier = getScoreTier(score);
  if (tier === "excellent") return "green";
  if (tier === "strong") return "blue";
  if (tier === "good") return "amber";
  if (tier === "moderate") return "orange";
  return "red";
}

import type { ScoreBucket } from "@/components/dashboard/ai-score-distribution";
import type { HiringProgressPoint } from "@/components/dashboard/hiring-progress-chart";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function hasLiveRecommendations(candidateCount: number): boolean {
  return candidateCount > 0;
}

export function hasLiveHiringProgress(hireCount: number): boolean {
  return hireCount > 0;
}

export function hasLiveScoreDistribution(jobMatchCount: number): boolean {
  return jobMatchCount > 0;
}

export function buildScoreBucketsFromScores(scores: number[]): ScoreBucket[] {
  const buckets: ScoreBucket[] = [
    { range: "0-19", count: 0, min: 0 },
    { range: "20-39", count: 0, min: 20 },
    { range: "40-59", count: 0, min: 40 },
    { range: "60-79", count: 0, min: 60 },
    { range: "80-100", count: 0, min: 80 },
  ];

  for (const score of scores) {
    if (score < 20) buckets[0].count++;
    else if (score < 40) buckets[1].count++;
    else if (score < 60) buckets[2].count++;
    else if (score < 80) buckets[3].count++;
    else buckets[4].count++;
  }

  return buckets;
}

export function buildHiringProgressFromHires(
  hiredDates: Date[],
  months = 7
): HiringProgressPoint[] {
  const now = new Date();
  const points: HiringProgressPoint[] = [];

  for (let offset = months - 1; offset >= 0; offset--) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthIndex = monthDate.getMonth();
    const hires = hiredDates.filter(
      (date) =>
        date.getFullYear() === monthDate.getFullYear() &&
        date.getMonth() === monthIndex
    ).length;

    points.push({
      month: MONTH_LABELS[monthIndex],
      hires,
      target: 0,
    });
  }

  const averageHires =
    points.reduce((sum, point) => sum + point.hires, 0) / Math.max(points.length, 1);

  return points.map((point) => ({
    ...point,
    target: Math.max(1, Math.round(Math.max(averageHires, point.hires) * 1.1)),
  }));
}

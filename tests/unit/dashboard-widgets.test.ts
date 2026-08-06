import {
  buildHiringProgressFromHires,
  buildScoreBucketsFromScores,
  hasLiveHiringProgress,
  hasLiveRecommendations,
  hasLiveScoreDistribution,
} from "@/features/analytics/dashboard-widgets";
import {
  SAMPLE_AI_RECOMMENDATIONS,
  SAMPLE_HIRING_PROGRESS,
  SAMPLE_SCORE_DISTRIBUTION,
} from "@/features/analytics/dashboard-sample-data";

describe("dashboard widget sample/live decisions", () => {
  it("uses sample recommendations when no candidates exist", () => {
    expect(hasLiveRecommendations(0)).toBe(false);
  });

  it("uses live recommendations when candidates exist", () => {
    expect(hasLiveRecommendations(3)).toBe(true);
  });

  it("uses sample hiring progress when no hires exist", () => {
    expect(hasLiveHiringProgress(0)).toBe(false);
  });

  it("uses live hiring progress when hires exist", () => {
    expect(hasLiveHiringProgress(2)).toBe(true);
  });

  it("uses sample score distribution when no job matches exist", () => {
    expect(hasLiveScoreDistribution(0)).toBe(false);
  });

  it("uses live score distribution when job matches exist", () => {
    expect(hasLiveScoreDistribution(5)).toBe(true);
  });

  it("never mixes sample and live recommendation records", () => {
    const live = [{ id: "live-1", candidateName: "Live Candidate" }];
    const data = hasLiveRecommendations(1) ? live : SAMPLE_AI_RECOMMENDATIONS;

    expect(data).toEqual(live);
    expect(data.some((item) => item.id.startsWith("sample-"))).toBe(false);
  });

  it("never mixes sample and live hiring progress records", () => {
    const live = buildHiringProgressFromHires([new Date("2026-03-15T00:00:00.000Z")]);
    const data = hasLiveHiringProgress(1) ? live : SAMPLE_HIRING_PROGRESS;

    expect(data).toEqual(live);
    expect(data).not.toEqual(SAMPLE_HIRING_PROGRESS);
  });

  it("never mixes sample and live score distribution records", () => {
    const live = buildScoreBucketsFromScores([92, 61, 44]);
    const data = hasLiveScoreDistribution(3) ? live : SAMPLE_SCORE_DISTRIBUTION;

    expect(data).toEqual(live);
    expect(data).not.toEqual(SAMPLE_SCORE_DISTRIBUTION);
  });

  it("builds score buckets from job match scores", () => {
    const buckets = buildScoreBucketsFromScores([95, 72, 55, 18, 88, 33]);

    expect(buckets.find((bucket) => bucket.range === "80-100")?.count).toBe(2);
    expect(buckets.find((bucket) => bucket.range === "60-79")?.count).toBe(1);
    expect(buckets.find((bucket) => bucket.range === "40-59")?.count).toBe(1);
    expect(buckets.find((bucket) => bucket.range === "20-39")?.count).toBe(1);
    expect(buckets.find((bucket) => bucket.range === "0-19")?.count).toBe(1);
  });

  it("builds monthly hiring progress from hire dates", () => {
    const progress = buildHiringProgressFromHires([
      new Date("2026-01-10T00:00:00.000Z"),
      new Date("2026-01-20T00:00:00.000Z"),
      new Date("2026-02-05T00:00:00.000Z"),
    ]);

    expect(progress).toHaveLength(7);
    expect(progress.some((point) => point.hires > 0)).toBe(true);
    expect(progress.every((point) => point.target >= 1)).toBe(true);
  });
});

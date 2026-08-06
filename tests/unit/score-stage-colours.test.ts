import {
  getScoreColour,
  getScoreTier,
  getScoreBadgeVariant,
} from "@/lib/score-colours";
import {
  getStageBadgeStyle,
  getStageColourToken,
  normalizeStageKey,
} from "@/lib/stage-colours";

describe("score-colours", () => {
  it("maps score bands to the expected labels", () => {
    expect(getScoreColour(95).label).toBe("Excellent match");
    expect(getScoreColour(82).label).toBe("Strong match");
    expect(getScoreColour(68).label).toBe("Good match");
    expect(getScoreColour(52).label).toBe("Moderate match");
    expect(getScoreColour(28).label).toBe("Weak match");
    expect(getScoreColour(null).label).toBe("Not analysed");
  });

  it("assigns distinct tiers across the score ranges", () => {
    expect(getScoreTier(95)).toBe("excellent");
    expect(getScoreTier(80)).toBe("strong");
    expect(getScoreTier(60)).toBe("good");
    expect(getScoreTier(45)).toBe("moderate");
    expect(getScoreTier(10)).toBe("weak");
    expect(getScoreTier(null)).toBe("none");
  });

  it("keeps legacy badge variant mapping usable", () => {
    expect(getScoreBadgeVariant(92)).toBe("success");
    expect(getScoreBadgeVariant(72)).toBe("warning");
    expect(getScoreBadgeVariant(45)).toBe("warning");
    expect(getScoreBadgeVariant(20)).toBe("destructive");
  });
});

describe("stage-colours", () => {
  it("normalises stage keys consistently", () => {
    expect(normalizeStageKey("reference check")).toBe("REFERENCE_CHECK");
    expect(normalizeStageKey("FINAL_INTERVIEW")).toBe("FINAL_INTERVIEW");
  });

  it("returns the requested palette tokens for core stages", () => {
    expect(getStageColourToken("APPLIED").text).toBe("#3B82F6");
    expect(getStageColourToken("SCREENING").text).toBe("#8B5CF6");
    expect(getStageColourToken("INTERVIEW").text).toBe("#F59E0B");
    expect(getStageColourToken("ASSESSMENT").text).toBe("#F97316");
    expect(getStageColourToken("REFERENCE_CHECK").text).toBe("#06B6D4");
    expect(getStageColourToken("OFFER").text).toBe("#22C55E");
    expect(getStageColourToken("HIRED").text).toBe("#15803D");
    expect(getStageColourToken("REJECTED").text).toBe("#EF4444");
    expect(getStageColourToken("WITHDRAWN").text).toBe("#94A3B8");
    expect(getStageColourToken("ARCHIVED").text).toBe("#64748B");
  });

  it("provides translucent badge styles", () => {
    const style = getStageBadgeStyle("APPLIED");
    expect(style.color).toBe("#3B82F6");
    expect(style.backgroundColor).toContain("0.12");
    expect(style.borderColor).toContain("0.28");
  });
});

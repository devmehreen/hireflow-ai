import {
  formatCurrency,
  formatDate,
  slugify,
  getInitials,
  getScoreBadgeVariant,
  pipelineStageLabel,
} from "@/lib/utils";

describe("formatCurrency", () => {
  it("formats GBP amounts", () => {
    expect(formatCurrency(42000)).toBe("£42,000");
  });

  it("formats USD amounts", () => {
    expect(formatCurrency(75000, "USD", "en-US")).toBe("$75,000");
  });
});

describe("formatDate", () => {
  it("formats dates in en-GB locale", () => {
    const result = formatDate(new Date("2026-07-25"));
    expect(result).toContain("2026");
  });
});

describe("slugify", () => {
  it("converts text to URL-safe slug", () => {
    expect(slugify("Registered Nurse - ICU")).toBe("registered-nurse-icu");
  });

  it("handles special characters", () => {
    expect(slugify("Senior Financial Analyst (ACA)")).toBe(
      "senior-financial-analyst-aca"
    );
  });
});

describe("getInitials", () => {
  it("returns uppercase initials", () => {
    expect(getInitials("Sarah", "Chen")).toBe("SC");
  });
});

describe("getScoreBadgeVariant", () => {
  it("returns success for high scores", () => {
    expect(getScoreBadgeVariant(92)).toBe("success");
  });

  it("returns warning for medium scores", () => {
    expect(getScoreBadgeVariant(72)).toBe("warning");
  });

  it("returns destructive for low scores", () => {
    expect(getScoreBadgeVariant(45)).toBe("destructive");
  });
});

describe("pipelineStageLabel", () => {
  it("formats pipeline stage names", () => {
    expect(pipelineStageLabel("FINAL_INTERVIEW")).toBe("Final Interview");
    expect(pipelineStageLabel("APPLIED")).toBe("Applied");
  });
});

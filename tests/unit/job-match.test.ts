import {
  jobMatchRequestSchema,
  jobMatchResultSchema,
  parseJobMatchResult,
} from "@/lib/validations/job-match";

const validResult = {
  matchScore: 84,
  recommendation: "good_match" as const,
  confidence: "medium" as const,
  summary: "Strong backend experience with relevant cloud skills.",
  strengths: ["5+ years Node.js", "AWS experience"],
  gaps: ["Limited team lead experience"],
  matchedSkills: ["TypeScript", "PostgreSQL"],
  missingSkills: ["Kubernetes"],
  experienceAssessment: "Experience aligns well with senior backend requirements.",
  educationAssessment: "Relevant degree in computer science.",
  interviewFocus: ["Probe leadership examples", "Ask about Kubernetes exposure"],
  scoreBreakdown: {
    skills: { score: 34, max: 40 },
    experience: { score: 30, max: 35 },
    education: { score: 8, max: 10 },
    niceToHave: { score: 12, max: 15 },
    overall: { score: 84, max: 100 },
  },
};

describe("jobMatchResultSchema", () => {
  it("accepts a valid job match result", () => {
    const result = jobMatchResultSchema.safeParse(validResult);
    expect(result.success).toBe(true);
  });

  it("accepts matchScore at lower bound 0", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      matchScore: 0,
      recommendation: "weak_match",
    });
    expect(result.success).toBe(true);
  });

  it("accepts matchScore at upper bound 100", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      matchScore: 100,
      recommendation: "strong_match",
    });
    expect(result.success).toBe(true);
  });

  it("rejects matchScore below 0", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      matchScore: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects matchScore above 100", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      matchScore: 101,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer matchScore", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      matchScore: 84.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid recommendation values", () => {
    const result = jobMatchResultSchema.safeParse({
      ...validResult,
      recommendation: "excellent_match",
    });
    expect(result.success).toBe(false);
  });
});

describe("jobMatchRequestSchema", () => {
  it("accepts a non-empty job description", () => {
    const result = jobMatchRequestSchema.safeParse({
      jobDescription: "We are hiring a senior backend engineer with Node.js experience.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty job description", () => {
    const result = jobMatchRequestSchema.safeParse({
      jobDescription: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects whitespace-only job descriptions", () => {
    const result = jobMatchRequestSchema.safeParse({
      jobDescription: "   ",
    });
    expect(result.success).toBe(false);
  });
});

describe("parseJobMatchResult", () => {
  it("returns parsed data for valid Gemini output", () => {
    expect(parseJobMatchResult(validResult)).toEqual(validResult);
  });

  it("throws for malformed Gemini output", () => {
    expect(() =>
      parseJobMatchResult({
        matchScore: "high",
        recommendation: "good_match",
      })
    ).toThrow("INVALID_JOB_MATCH_RESPONSE");
  });
});

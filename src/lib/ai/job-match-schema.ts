/**
 * JSON Schema for Gemini structured job match output.
 */
const breakdownCategory = {
  type: "object",
  properties: {
    score: { type: "integer", minimum: 0 },
    max: { type: "integer", minimum: 1 },
  },
  required: ["score", "max"],
};

export const JOB_MATCH_JSON_SCHEMA = {
  type: "object",
  properties: {
    matchScore: { type: "integer", minimum: 0, maximum: 100 },
    recommendation: {
      type: "string",
      enum: ["strong_match", "good_match", "partial_match", "weak_match"],
    },
    confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
    },
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    gaps: { type: "array", items: { type: "string" } },
    matchedSkills: { type: "array", items: { type: "string" } },
    missingSkills: { type: "array", items: { type: "string" } },
    experienceAssessment: { type: "string" },
    educationAssessment: { type: "string" },
    interviewFocus: { type: "array", items: { type: "string" } },
    scoreBreakdown: {
      type: "object",
      properties: {
        skills: breakdownCategory,
        experience: breakdownCategory,
        education: breakdownCategory,
        niceToHave: breakdownCategory,
        overall: breakdownCategory,
      },
      required: ["skills", "experience", "education", "niceToHave", "overall"],
    },
  },
  required: [
    "matchScore",
    "recommendation",
    "summary",
    "strengths",
    "gaps",
    "matchedSkills",
    "missingSkills",
    "experienceAssessment",
    "educationAssessment",
    "interviewFocus",
    "scoreBreakdown",
  ],
} as const;

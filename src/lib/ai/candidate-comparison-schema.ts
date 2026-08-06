/**
 * JSON Schema for Gemini structured candidate comparison output.
 */
export const CANDIDATE_COMPARISON_JSON_SCHEMA = {
  type: "object",
  properties: {
    recommendedCandidateId: { type: ["string", "null"] },
    recommendation: { type: "string" },
    ranking: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          candidateId: { type: "string" },
          rank: { type: "integer", minimum: 1 },
          reason: { type: "string" },
        },
        required: ["candidateId", "rank", "reason"],
      },
    },
    keyTradeOffs: { type: "array", items: { type: "string" } },
    interviewRecommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          candidateId: { type: "string" },
          focusAreas: { type: "array", items: { type: "string" } },
        },
        required: ["candidateId", "focusAreas"],
      },
    },
    confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
    },
  },
  required: [
    "recommendedCandidateId",
    "recommendation",
    "ranking",
    "keyTradeOffs",
    "interviewRecommendations",
    "confidence",
  ],
} as const;

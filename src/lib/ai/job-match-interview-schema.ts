export const JOB_MATCH_INTERVIEW_JSON_SCHEMA = {
  type: "object",
  properties: {
    technical: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          strongAnswer: { type: "string" },
          redFlags: { type: "array", items: { type: "string" } },
        },
        required: ["question", "strongAnswer", "redFlags"],
      },
      minItems: 5,
      maxItems: 5,
    },
    behavioural: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          strongAnswer: { type: "string" },
          redFlags: { type: "array", items: { type: "string" } },
        },
        required: ["question", "strongAnswer", "redFlags"],
      },
      minItems: 3,
      maxItems: 3,
    },
    followUp: { type: "array", items: { type: "string" } },
  },
  required: ["technical", "behavioural", "followUp"],
} as const;

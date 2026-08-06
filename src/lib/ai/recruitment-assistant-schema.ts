/**
 * JSON Schema for Gemini structured recruitment assistant output.
 */
export const RECRUITMENT_ASSISTANT_JSON_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    candidates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          role: { type: ["string", "null"] },
          experience: { type: ["string", "null"] },
          skills: { type: "array", items: { type: "string" } },
          stage: { type: ["string", "null"] },
          matchScore: { type: ["integer", "null"], minimum: 0, maximum: 100 },
          highlight: { type: ["string", "null"] },
        },
        required: ["id", "name", "skills"],
      },
    },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string" },
          label: { type: "string" },
          entityId: { type: "string" },
        },
        required: ["type", "label"],
      },
    },
    suggestedActions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "open_profile",
              "compare_candidates",
              "schedule_interview",
              "generate_email",
              "move_shortlist",
              "view_applications",
            ],
          },
          label: { type: "string" },
          candidateId: { type: "string" },
          candidateIds: { type: "array", items: { type: "string" } },
          jobId: { type: "string" },
        },
        required: ["type", "label"],
      },
    },
    followUpSuggestions: { type: "array", items: { type: "string" } },
    noEvidence: { type: "boolean" },
  },
  required: [
    "answer",
    "candidates",
    "sources",
    "suggestedActions",
    "followUpSuggestions",
    "noEvidence",
  ],
} as const;

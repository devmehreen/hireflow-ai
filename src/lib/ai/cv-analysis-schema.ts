/**
 * JSON Schema for Gemini structured CV analysis output.
 * Validated again with Zod after parsing.
 */
export const CV_ANALYSIS_JSON_SCHEMA = {
  type: "object",
  properties: {
    fullName: { type: ["string", "null"] },
    email: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    location: { type: ["string", "null"] },
    currentJobTitle: { type: ["string", "null"] },
    company: { type: ["string", "null"] },
    appliedRole: { type: ["string", "null"] },
    employmentType: { type: ["string", "null"] },
    salaryExpectation: { type: ["string", "null"] },
    yearsOfExperience: { type: ["integer", "null"] },
    source: { type: ["string", "null"] },
    skills: {
      type: "array",
      items: { type: "string" },
    },
    professionalSummary: { type: ["string", "null"] },
    education: {
      type: "array",
      items: {
        type: "object",
        properties: {
          institution: { type: "string" },
          degree: { type: ["string", "null"] },
          field: { type: ["string", "null"] },
          startDate: { type: ["string", "null"] },
          endDate: { type: ["string", "null"] },
          grade: { type: ["string", "null"] },
        },
        required: ["institution"],
      },
    },
    employmentHistory: {
      type: "array",
      items: {
        type: "object",
        properties: {
          company: { type: "string" },
          title: { type: "string" },
          startDate: { type: ["string", "null"] },
          endDate: { type: ["string", "null"] },
          current: { type: ["boolean", "null"] },
          description: { type: ["string", "null"] },
          location: { type: ["string", "null"] },
        },
        required: ["company", "title"],
      },
    },
    certifications: {
      type: "array",
      items: { type: "string" },
    },
    projects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          description: { type: ["string", "null"] },
          technologies: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: ["name"],
      },
    },
    languages: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: [
    "fullName",
    "email",
    "phone",
    "location",
    "currentJobTitle",
    "company",
    "appliedRole",
    "employmentType",
    "salaryExpectation",
    "yearsOfExperience",
    "source",
    "skills",
    "professionalSummary",
    "education",
    "employmentHistory",
    "certifications",
    "projects",
    "languages",
  ],
} as const;

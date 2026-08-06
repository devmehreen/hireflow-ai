import { z } from "zod";

const nullableString = z.string().nullable();

export const cvAnalysisEmploymentSchema = z.object({
  company: z.string(),
  title: z.string(),
  startDate: nullableString.optional(),
  endDate: nullableString.optional(),
  current: z.boolean().nullable().optional(),
  description: nullableString.optional(),
  location: nullableString.optional(),
});

export const cvAnalysisEducationSchema = z.object({
  institution: z.string(),
  degree: nullableString.optional(),
  field: nullableString.optional(),
  startDate: nullableString.optional(),
  endDate: nullableString.optional(),
  grade: nullableString.optional(),
});

export const cvAnalysisProjectSchema = z.object({
  name: z.string(),
  description: nullableString.optional(),
  technologies: z.array(z.string()).optional().default([]),
});

export const yearsExperienceSourceSchema = z.enum([
  "explicit_statement",
  "employment_dates",
  "unknown",
]);

export const cvAnalysisResultSchema = z.object({
  fullName: nullableString,
  email: z.union([z.string().email(), z.null()]),
  phone: nullableString,
  location: nullableString,
  currentJobTitle: nullableString,
  company: nullableString,
  appliedRole: nullableString,
  employmentType: nullableString,
  salaryExpectation: nullableString,
  yearsOfExperience: z.number().int().min(0).max(60).nullable(),
  yearsExperience: z.number().int().min(0).max(60).nullable().optional(),
  yearsExperienceSource: yearsExperienceSourceSchema.optional(),
  yearsExperienceEvidence: nullableString.optional(),
  yearsExperienceConflictWarning: nullableString.optional(),
  source: nullableString,
  skills: z.array(z.string()).default([]),
  professionalSummary: nullableString,
  education: z.array(cvAnalysisEducationSchema).default([]),
  employmentHistory: z.array(cvAnalysisEmploymentSchema).default([]),
  certifications: z.array(z.string()).default([]),
  projects: z.array(cvAnalysisProjectSchema).default([]),
  languages: z.array(z.string()).default([]),
});

export type CvAnalysisResult = z.infer<typeof cvAnalysisResultSchema>;

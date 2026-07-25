import { z } from "zod";

export const signUpSchema = z
  .object({
    firstName: z.string().min(1, "First name is required").max(50),
    lastName: z.string().min(1, "Last name is required").max(50),
    email: z.string().email("Invalid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/[a-z]/, "Password must contain a lowercase letter")
      .regex(/[0-9]/, "Password must contain a number"),
    confirmPassword: z.string(),
    organisationName: z
      .string()
      .min(2, "Organisation name is required")
      .max(100),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  mfaToken: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/[a-z]/, "Password must contain a lowercase letter")
      .regex(/[0-9]/, "Password must contain a number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const jobSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().min(50, "Description must be at least 50 characters"),
  department: z.string().optional(),
  industry: z.string().optional(),
  employmentType: z.enum([
    "FULL_TIME",
    "PART_TIME",
    "CONTRACT",
    "TEMPORARY",
    "INTERNSHIP",
    "FREELANCE",
  ]),
  workArrangement: z.enum(["REMOTE", "HYBRID", "ON_SITE"]),
  location: z.string().optional(),
  country: z.string().optional(),
  salaryMin: z.number().int().positive().optional(),
  salaryMax: z.number().int().positive().optional(),
  salaryCurrency: z.string().default("GBP"),
  requiredQualifications: z.array(z.string()).default([]),
  preferredQualifications: z.array(z.string()).default([]),
  requiredSkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  experienceMin: z.number().int().min(0).optional(),
  experienceMax: z.number().int().min(0).optional(),
  benefits: z.array(z.string()).default([]),
  closingDate: z.string().datetime().optional(),
  headcount: z.number().int().min(1).default(1),
});

export const noteSchema = z.object({
  content: z.string().min(1, "Note cannot be empty").max(5000),
  mentions: z.array(z.string()).default([]),
  isPrivate: z.boolean().default(false),
});

export const interviewSchema = z.object({
  applicationId: z.string(),
  title: z.string().min(3),
  type: z.enum(["PHONE", "VIDEO", "IN_PERSON", "PANEL", "TECHNICAL", "BEHAVIOURAL"]),
  scheduledAt: z.string().datetime(),
  duration: z.number().int().min(15).max(480).default(60),
  location: z.string().optional(),
  meetingUrl: z.string().url().optional().or(z.literal("")),
  assigneeId: z.string().optional(),
  notes: z.string().optional(),
});

export const naturalLanguageSearchSchema = z.object({
  query: z.string().min(3, "Search query must be at least 3 characters"),
  jobId: z.string().optional(),
});

const pipelineStageEnum = z.enum([
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "ASSESSMENT",
  "FINAL_INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
]);

const jobStatusEnum = z.enum([
  "DRAFT",
  "OPEN",
  "PAUSED",
  "CLOSED",
  "ARCHIVED",
]);

const applicationStatusEnum = z.enum([
  "ACTIVE",
  "WITHDRAWN",
  "REJECTED",
  "HIRED",
]);

const interviewStatusEnum = z.enum([
  "SCHEDULED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "RESCHEDULED",
]);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const jobFilterSchema = paginationSchema.extend({
  status: jobStatusEnum.optional(),
  department: z.string().optional(),
  search: z.string().optional(),
});

export const jobUpdateSchema = jobSchema.partial().extend({
  status: jobStatusEnum.optional(),
});

export const candidateUpdateSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  linkedIn: z.string().optional(),
  portfolio: z.string().optional(),
  summary: z.string().max(5000).optional(),
  skills: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
  licences: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  source: z.string().optional(),
});

export const candidateFilterSchema = paginationSchema.extend({
  search: z.string().optional(),
  tags: z.string().optional(),
});

export const applicationFilterSchema = paginationSchema.extend({
  jobId: z.string().optional(),
  stage: pipelineStageEnum.optional(),
  status: applicationStatusEnum.optional(),
});

export const stageChangeSchema = z.object({
  stage: pipelineStageEnum,
  note: z.string().max(1000).optional(),
});

export const compareCandidatesSchema = z.object({
  candidateIds: z
    .array(z.string())
    .min(2, "At least 2 candidates are required"),
  jobId: z.string().optional(),
});

export const interviewUpdateSchema = interviewSchema
  .partial()
  .omit({ applicationId: true });

export const interviewFilterSchema = paginationSchema.extend({
  applicationId: z.string().optional(),
  status: interviewStatusEnum.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const noteCreateSchema = noteSchema.extend({
  candidateId: z.string(),
});

export const noteFilterSchema = z.object({
  candidateId: z.string(),
});

export const notificationUpdateSchema = z.object({
  ids: z.array(z.string()).optional(),
  markAll: z.boolean().optional(),
});

export const funnelFilterSchema = z.object({
  jobId: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type JobInput = z.infer<typeof jobSchema>;
export type InterviewInput = z.infer<typeof interviewSchema>;

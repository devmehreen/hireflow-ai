import { z } from "zod";

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .min(1, "Full name is required")
      .max(100, "Full name is too long"),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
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
  mentions: z.array(z.string().min(1)).default([]),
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

export const interviewCreateSchema = interviewSchema.extend({
  requestId: z.string().uuid(),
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
  closingDate: z.string().datetime().nullable().optional(),
});

const candidateStageEnum = z.enum([
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
]);

const candidateSourceEnum = z.enum([
  "LinkedIn",
  "Indeed",
  "Referral",
  "Careers page",
  "Recruitment agency",
  "Other",
]);

export const candidateCreateSchema = z
  .object({
    fullName: z.string().min(1, "Full name is required").max(100),
    email: z.string().min(1, "Email is required").email("Please enter a valid email"),
    jobId: z.string().min(1).optional().or(z.literal("")),
    currentStage: candidateStageEnum.default("APPLIED"),
    phone: z.string().max(30).optional().or(z.literal("")),
    location: z.string().max(200).optional().or(z.literal("")),
    currentJobTitle: z.string().max(200).optional().or(z.literal("")),
    company: z.string().max(200).optional().or(z.literal("")),
    employmentType: z.string().max(100).optional().or(z.literal("")),
    salaryExpectation: z.string().max(100).optional().or(z.literal("")),
    yearsOfExperience: z
      .union([z.literal(""), z.coerce.number().int().min(0).max(60)])
      .optional()
      .transform((value) => (value === "" || value == null ? undefined : value)),
    source: candidateSourceEnum.optional().or(z.literal("")),
    skills: z.array(z.string().min(1).max(80)).default([]),
    summary: z.string().max(5000).optional().or(z.literal("")),
    recruiterNotes: z.string().max(5000).optional().or(z.literal("")),
  })
  .strict();

export const candidateUpdateSchema = candidateCreateSchema
  .omit({ jobId: true })
  .partial();

export const candidateFilterSchema = paginationSchema.extend({
  search: z.string().optional(),
  stage: candidateStageEnum.optional(),
  appliedRole: z.string().optional(),
  source: candidateSourceEnum.optional(),
  tags: z.string().optional(),
});

export const candidateStageChangeSchema = z.object({
  currentStage: candidateStageEnum,
});

export const applicationFilterSchema = paginationSchema.extend({
  jobId: z.string().optional(),
  stage: pipelineStageEnum.optional(),
  status: applicationStatusEnum.optional(),
});

export const applicationCreateSchema = z.object({
  candidateId: z.string(),
  jobId: z.string(),
  stage: pipelineStageEnum.default("APPLIED"),
  source: z.string().max(100).optional(),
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
  .omit({ applicationId: true })
  .extend({
    status: interviewStatusEnum.optional(),
    cancellationReason: z.string().max(500).optional(),
  });

export const interviewFilterSchema = paginationSchema.extend({
  applicationId: z.string().optional(),
  status: interviewStatusEnum.optional(),
  activeOnly: z.coerce.boolean().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const noteCreateSchema = noteSchema.extend({
  candidateId: z.string(),
});

export const noteUpdateSchema = noteSchema.pick({
  content: true,
  isPrivate: true,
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
export type JobUpdateInput = z.infer<typeof jobUpdateSchema>;
export type InterviewInput = z.infer<typeof interviewSchema>;
export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;
export type CandidateCreateInput = z.infer<typeof candidateCreateSchema>;
export type CandidateUpdateInput = z.infer<typeof candidateUpdateSchema>;
export type ApplicationCreateInput = z.infer<typeof applicationCreateSchema>;

import { z } from "zod";

export const assistantChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

export const assistantChatRequestSchema = z.object({
  message: z.string().min(2, "Message must be at least 2 characters").max(2000),
  history: z.array(assistantChatMessageSchema).max(20).default([]),
});

export const assistantCandidateCardSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().nullable().optional(),
  experience: z.string().nullable().optional(),
  skills: z.array(z.string()).default([]),
  stage: z.string().nullable().optional(),
  matchScore: z.number().int().min(0).max(100).nullable().optional(),
  highlight: z.string().nullable().optional(),
});

export const assistantSourceSchema = z.object({
  type: z.string().min(1),
  label: z.string().min(1),
  entityId: z.string().optional(),
});

export const assistantActionTypeSchema = z.enum([
  "open_profile",
  "compare_candidates",
  "schedule_interview",
  "generate_email",
  "move_shortlist",
  "view_applications",
]);

export const assistantSuggestedActionSchema = z.object({
  type: assistantActionTypeSchema,
  label: z.string().min(1),
  candidateId: z.string().optional(),
  candidateIds: z.array(z.string()).optional(),
  jobId: z.string().optional(),
});

export const recruitmentAssistantResultSchema = z.object({
  answer: z.string().min(1),
  candidates: z.array(assistantCandidateCardSchema).default([]),
  sources: z.array(assistantSourceSchema).default([]),
  suggestedActions: z.array(assistantSuggestedActionSchema).default([]),
  followUpSuggestions: z.array(z.string()).default([]),
  noEvidence: z.boolean().default(false),
});

export type AssistantChatRequest = z.infer<typeof assistantChatRequestSchema>;
export type RecruitmentAssistantResult = z.infer<
  typeof recruitmentAssistantResultSchema
>;

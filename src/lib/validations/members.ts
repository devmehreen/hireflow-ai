import { z } from "zod";
import { UserRole } from "@prisma/client";

const inviteRoleValues = [
  UserRole.HR_ADMIN,
  UserRole.RECRUITER,
  UserRole.HIRING_MANAGER,
  UserRole.INTERVIEWER,
  UserRole.VIEWER,
] as const;

export const inviteMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .transform((value) => value.toLowerCase()),
  role: z.enum(inviteRoleValues, {
    errorMap: () => ({ message: "Please select a valid role" }),
  }),
  department: z
    .string()
    .trim()
    .max(100, "Department is too long")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
  personalMessage: z
    .string()
    .trim()
    .max(500, "Message is too long")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
});

export const updateMemberSchema = z
  .object({
    role: z.nativeEnum(UserRole).optional(),
    isActive: z.boolean().optional(),
    department: z
      .string()
      .trim()
      .max(100, "Department is too long")
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.role !== undefined ||
      data.isActive !== undefined ||
      data.department !== undefined,
    {
      message: "At least one field must be provided",
    }
  );

export const acceptInvitationSchema = z.object({
  token: z.string().min(1, "Invitation token is required"),
});

export const registerWithInviteSchema = z
  .object({
    inviteToken: z.string().min(1, "Invitation token is required"),
    fullName: z
      .string()
      .min(1, "Full name is required")
      .max(100, "Full name is too long"),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Please enter a valid email address")
      .transform((value) => value.toLowerCase()),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type RegisterWithInviteInput = z.infer<typeof registerWithInviteSchema>;

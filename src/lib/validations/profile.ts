import { z } from "zod";

const profileNameField = z
  .string()
  .trim()
  .min(1, "Name cannot be empty")
  .max(100, "Name is too long")
  .regex(
    /^[\p{L}\s'-]+$/u,
    "Use letters, spaces, apostrophes, or hyphens only"
  );

export const profileUpdateSchema = z
  .object({
    firstName: profileNameField,
    lastName: profileNameField,
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

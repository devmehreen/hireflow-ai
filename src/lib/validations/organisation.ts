import { z } from "zod";

export const organisationNameUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Organisation name cannot be empty")
      .max(120, "Organisation name is too long"),
  })
  .strict();

export type OrganisationNameUpdateInput = z.infer<
  typeof organisationNameUpdateSchema
>;

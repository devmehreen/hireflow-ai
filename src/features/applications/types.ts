import type { PipelineStage } from "@prisma/client";

export const APPLICATION_STAGES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const satisfies readonly PipelineStage[];

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

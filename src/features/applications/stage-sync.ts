import type { CandidateStage, PipelineStage } from "@prisma/client";
import { APPLICATION_STAGES, type ApplicationStage } from "@/features/applications/types";

const APPLICATION_STAGE_SET = new Set<string>(APPLICATION_STAGES);

export function pipelineStageToCandidateStage(
  stage: PipelineStage
): CandidateStage | null {
  if (APPLICATION_STAGE_SET.has(stage)) {
    return stage as ApplicationStage;
  }

  switch (stage) {
    case "SHORTLISTED":
    case "ASSESSMENT":
      return "SCREENING";
    case "FINAL_INTERVIEW":
      return "INTERVIEW";
    default:
      return null;
  }
}

import type { CandidateStage } from "@prisma/client";

type CandidateApplicationRef = {
  id?: string;
  stage?: string;
};

export type CandidateStageUpdateTarget =
  | {
      type: "application";
      applicationId: string;
      currentStage: string;
    }
  | {
      type: "candidate";
      candidateId: string;
      currentStage: CandidateStage;
    }
  | { type: "none" };

type CandidateStageSource = {
  id: string;
  currentStage: CandidateStage;
  applications?: CandidateApplicationRef[];
};

export function getApplicationCountForStageUpdate(
  candidate: Pick<CandidateStageSource, "applications">
): number {
  return candidate.applications?.length ?? 0;
}

export function getDisplayedCandidateStage(candidate: CandidateStageSource): string {
  const applicationCount = getApplicationCountForStageUpdate(candidate);

  if (applicationCount === 1 && candidate.applications?.[0]?.stage) {
    return candidate.applications[0].stage;
  }

  return candidate.currentStage;
}

export function resolveCandidateStageUpdateTarget(
  candidate: CandidateStageSource
): CandidateStageUpdateTarget {
  const applicationCount = getApplicationCountForStageUpdate(candidate);

  if (applicationCount === 1 && candidate.applications?.[0]?.id) {
    return {
      type: "application",
      applicationId: candidate.applications[0].id,
      currentStage: candidate.applications[0].stage ?? candidate.currentStage,
    };
  }

  if (applicationCount === 0) {
    return { type: "none" };
  }

  return {
    type: "candidate",
    candidateId: candidate.id,
    currentStage: candidate.currentStage,
  };
}

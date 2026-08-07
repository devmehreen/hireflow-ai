"use client";

import type { CandidateStage } from "@prisma/client";
import { StageBadge } from "@/components/candidates/stage-badge";
import {
  getApplicationCountForStageUpdate,
  getDisplayedCandidateStage,
} from "@/features/candidates/candidate-stage-update";

type CandidateStageDisplayProps = {
  candidate: {
    id: string;
    currentStage: CandidateStage | string;
    applications?: Array<{ id?: string; stage?: string }>;
  };
  className?: string;
};

export function CandidateStageDisplay({
  candidate,
  className,
}: CandidateStageDisplayProps) {
  const applicationCount = getApplicationCountForStageUpdate(candidate);

  if (applicationCount > 1) {
    return (
      <span className="text-xs text-muted-foreground">
        Multiple applications
      </span>
    );
  }

  const displayedStage = getDisplayedCandidateStage({
    id: candidate.id,
    currentStage: candidate.currentStage as CandidateStage,
    applications: candidate.applications?.map((application, index) => ({
      id: application.id ?? `application-${index}`,
      stage: application.stage ?? String(candidate.currentStage),
    })),
  });

  return <StageBadge stage={displayedStage} className={className} />;
}

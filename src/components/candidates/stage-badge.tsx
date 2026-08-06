import type { CandidateStage } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { pipelineStageLabel } from "@/lib/utils";
import { getStageBadgeClassName, getStageBadgeStyle } from "@/lib/stage-colours";
import { cn } from "@/lib/utils";

interface StageBadgeProps {
  stage: CandidateStage | string;
  className?: string;
}

export function StageBadge({ stage, className }: StageBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(getStageBadgeClassName(stage), className)}
      style={getStageBadgeStyle(stage)}
    >
      {pipelineStageLabel(stage)}
    </Badge>
  );
}

import type { CandidateStage } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { pipelineStageLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

const STAGE_VARIANT: Record<
  CandidateStage,
  "default" | "secondary" | "success" | "warning" | "destructive" | "outline"
> = {
  APPLIED: "secondary",
  SCREENING: "outline",
  INTERVIEW: "default",
  OFFER: "warning",
  HIRED: "success",
  REJECTED: "destructive",
};

interface StageBadgeProps {
  stage: CandidateStage | string;
  className?: string;
}

export function StageBadge({ stage, className }: StageBadgeProps) {
  const key = stage as CandidateStage;
  const variant = STAGE_VARIANT[key] ?? "secondary";

  return (
    <Badge variant={variant} className={cn("font-normal", className)}>
      {pipelineStageLabel(stage)}
    </Badge>
  );
}

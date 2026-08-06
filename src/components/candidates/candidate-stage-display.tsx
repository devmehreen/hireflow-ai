import { Badge } from "@/components/ui/badge";
import { StageBadge } from "@/components/candidates/stage-badge";
import { getApplicationCount } from "@/features/candidates/candidate-application-display";
import { cn } from "@/lib/utils";

type CandidateStageDisplaySource = {
  currentStage: string;
  applications?: Array<{ stage?: string }>;
  _count?: { applications: number };
  applicationMatchSummary?: { activeApplicationCount: number };
};

interface CandidateStageDisplayProps {
  candidate: CandidateStageDisplaySource;
  className?: string;
}

export function CandidateStageDisplay({
  candidate,
  className,
}: CandidateStageDisplayProps) {
  const applicationCount = getApplicationCount(candidate);

  if (applicationCount === 0) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-border/80 bg-muted/40 font-normal text-muted-foreground",
          className
        )}
      >
        Talent pool
      </Badge>
    );
  }

  if (applicationCount === 1 && candidate.applications?.[0]?.stage) {
    return <StageBadge stage={candidate.applications[0].stage} className={className} />;
  }

  return <StageBadge stage={candidate.currentStage} className={className} />;
}

"use client";

import Link from "next/link";
import { ArrowUpRight, Briefcase, UserCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { buildAssistantCandidateProfileHref } from "@/features/assistant/assistant-navigation";
import { getScoreColor, pipelineStageLabel, cn } from "@/lib/utils";
import type { AssistantCandidateCard } from "@/features/assistant/types";

interface AssistantCandidateCardProps {
  candidate: AssistantCandidateCard;
  conversationId: string;
  onNavigateToProfile?: () => void;
}

export function AssistantCandidateCardView({
  candidate,
  conversationId,
  onNavigateToProfile,
}: AssistantCandidateCardProps) {
  const scoreClass =
    candidate.matchScore != null ? getScoreColor(candidate.matchScore) : null;
  const profileHref = buildAssistantCandidateProfileHref(
    candidate.id,
    conversationId
  );

  return (
    <Card className="overflow-hidden border-border/60 bg-card/80 shadow-sm">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <UserCircle className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <p className="truncate font-semibold tracking-tight">{candidate.name}</p>
            </div>
            {candidate.role && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{candidate.role}</span>
              </p>
            )}
          </div>
          {candidate.matchScore != null && (
            <Badge
              variant="secondary"
              className={cn("shrink-0 font-semibold tabular-nums", scoreClass)}
            >
              {candidate.matchScore}% match
            </Badge>
          )}
        </div>

        {candidate.highlight && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {candidate.highlight}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5">
          {candidate.experience && (
            <Badge variant="outline" className="text-xs">
              {candidate.experience}
            </Badge>
          )}
          {candidate.stage && (
            <Badge variant="outline" className="text-xs">
              {pipelineStageLabel(candidate.stage)}
            </Badge>
          )}
          {candidate.skills.slice(0, 4).map((skill) => (
            <Badge key={skill} variant="secondary" className="text-xs">
              {skill}
            </Badge>
          ))}
        </div>

        <Button asChild size="sm" variant="outline" className="w-full sm:w-auto">
          <Link href={profileHref} onClick={onNavigateToProfile}>
            View profile
            <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

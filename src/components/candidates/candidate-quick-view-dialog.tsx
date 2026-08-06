"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MatchScoreRing } from "@/components/candidates/match-score-ring";
import {
  candidateFullName,
  formatLocation,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import { getCandidateApplicationDisplay } from "@/features/candidates/candidate-application-display";
import { getScoreColour } from "@/lib/score-colours";
import { formatDate } from "@/lib/utils";

interface CandidateQuickViewDialogProps {
  candidate: CandidateWithMeta | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CandidateQuickViewDialog({
  candidate,
  open,
  onOpenChange,
}: CandidateQuickViewDialogProps) {
  if (!candidate) return null;

  const name = candidateFullName(candidate);
  const matchSummary = candidate.applicationMatchSummary;
  const singleMatch = matchSummary?.singleApplicationMatch;
  const applicationDisplay = getCandidateApplicationDisplay(candidate);
  const location = formatLocation(candidate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            {applicationDisplay.primary}
            {applicationDisplay.secondary ? ` · ${applicationDisplay.secondary}` : ""}
            {location ? ` · ${location}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {singleMatch ? (
            <div className="flex items-center gap-4 rounded-xl border border-border/50 bg-muted/20 p-4">
              <MatchScoreRing score={singleMatch.matchScore} size={88} />
              <div className="space-y-1">
                <p className="text-sm font-medium">Job match</p>
                <p className="text-xs text-muted-foreground">
                  {singleMatch.matchScore}% · {getScoreColour(singleMatch.matchScore).label}
                </p>
                <p className="text-xs text-muted-foreground">{singleMatch.jobTitle}</p>
              </div>
            </div>
          ) : matchSummary && matchSummary.analysedApplicationCount > 1 ? (
            <div className="rounded-xl border border-border/50 bg-muted/20 px-4 py-6 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-primary/60" />
              <p className="text-sm text-muted-foreground">
                {matchSummary.analysedApplicationCount} analysed job matches
              </p>
              <Button type="button" variant="link" className="mt-2 h-auto p-0" asChild>
                <Link href={`/candidates/${candidate.id}#applications`}>
                  View matches
                </Link>
              </Button>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-primary/60" />
              <p className="text-sm text-muted-foreground">Not analysed</p>
            </div>
          )}

          <div className="grid gap-2 text-sm">
            {candidate.email && <p>{candidate.email}</p>}
            {candidate.phone && <p>{candidate.phone}</p>}
            {candidate.skills.length > 0 && (
              <p className="text-muted-foreground">
                Skills: {candidate.skills.slice(0, 5).join(", ")}
                {candidate.skills.length > 5 ? "…" : ""}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Added {formatDate(candidate.createdAt)}
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <div className="flex gap-2">
            <Button type="button" asChild>
              <Link href={`/candidates/${candidate.id}`}>Open profile</Link>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

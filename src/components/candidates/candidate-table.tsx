"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, MoreHorizontal, Pencil, Sparkles, Trash2 } from "lucide-react";
import type { CandidateStage } from "@prisma/client";
import { CandidateStageDisplay } from "@/components/candidates/candidate-stage-display";
import { DeleteCandidateDialog } from "@/components/candidates/delete-candidate-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import { CandidateQuickViewDialog } from "@/components/candidates/candidate-quick-view-dialog";
import { usePermissions } from "@/hooks/use-permissions";
import { MatchScoreRing } from "@/components/candidates/match-score-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api/client";
import { formatDate, pipelineStageLabel } from "@/lib/utils";
import {
  candidateFullName,
  formatLocation,
  CANDIDATE_STAGES,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import {
  getCandidateApplicationDisplay,
  getApplicationCount,
} from "@/features/candidates/candidate-application-display";
import { resolveCandidateStageUpdateTarget } from "@/features/candidates/candidate-stage-update";
import { getScoreColour } from "@/lib/score-colours";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface CandidateTableProps {
  candidates: CandidateWithMeta[];
}

function invalidateStageQueries(
  queryClient: ReturnType<typeof useQueryClient>
) {
  queryClient.invalidateQueries({ queryKey: ["candidates"] });
  queryClient.invalidateQueries({ queryKey: ["candidate"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
  queryClient.invalidateQueries({ queryKey: ["candidate-stats"] });
  queryClient.invalidateQueries({ queryKey: ["pipeline-applications"] });
  queryClient.invalidateQueries({ queryKey: ["job-applications"] });
  queryClient.invalidateQueries({ queryKey: ["jobs"] });
  queryClient.invalidateQueries({ queryKey: ["job"] });
}

export function CandidateTable({ candidates }: CandidateTableProps) {
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManagePipeline = can("MANAGE_PIPELINE");
  const [quickViewCandidate, setQuickViewCandidate] = useState<CandidateWithMeta | null>(
    null
  );

  const stageMutation = useMutation({
    mutationFn: async ({
      candidate,
      stage,
    }: {
      candidate: CandidateWithMeta;
      stage: CandidateStage;
    }) => {
      const target = resolveCandidateStageUpdateTarget(candidate);

      if (target.type === "none") {
        throw new Error("This candidate has no job application to update.");
      }

      if (target.type === "application") {
        return apiFetch(`/api/applications/${target.applicationId}/stage`, {
          method: "PATCH",
          body: JSON.stringify({ stage }),
        });
      }

      return apiFetch(`/api/candidates/${target.candidateId}`, {
        method: "PATCH",
        body: JSON.stringify({ currentStage: stage }),
      });
    },
    onSuccess: () => {
      invalidateStageQueries(queryClient);
      toast({ title: "Stage updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to update stage",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card shadow-soft">
        <table className="data-table min-w-[1100px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Applications</th>
              <th>Contact</th>
              <th>Location</th>
              <th>Skills</th>
              <th>Job match</th>
              <th>Stage</th>
              <th>Added</th>
              <th className="w-32" />
            </tr>
          </thead>
          <tbody>
            {candidates.map((candidate) => {
              const name = candidateFullName(candidate);
              const location = formatLocation(candidate);
              const matchSummary = candidate.applicationMatchSummary;
              const singleMatch = matchSummary?.singleApplicationMatch;
              const applicationDisplay = getCandidateApplicationDisplay(candidate);
              const applicationCount = getApplicationCount(candidate);
              const stageTarget = resolveCandidateStageUpdateTarget(candidate);
              const canChangeStage =
                canManagePipeline &&
                stageTarget.type !== "none" &&
                applicationCount <= 1;

              return (
                <tr
                  key={candidate.id}
                  className="transition-colors hover:bg-muted/30"
                >
                  <td>
                    <Link
                      href={`/candidates/${candidate.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {name}
                    </Link>
                    {candidate.currentJobTitle && (
                      <p className="text-xs text-muted-foreground">
                        {candidate.currentJobTitle}
                      </p>
                    )}
                  </td>
                  <td>
                    <p>{applicationDisplay.primary}</p>
                    {applicationDisplay.secondary ? (
                      <p className="text-xs text-muted-foreground">
                        {applicationDisplay.secondary}
                      </p>
                    ) : null}
                    {applicationCount > 1 ? (
                      <Link
                        href={`/candidates/${candidate.id}#applications`}
                        className="text-xs text-primary hover:underline"
                      >
                        View applications
                      </Link>
                    ) : null}
                  </td>
                  <td>
                    <p className="text-sm">{candidate.email ?? "—"}</p>
                    {candidate.phone && (
                      <p className="text-xs text-muted-foreground">{candidate.phone}</p>
                    )}
                  </td>
                  <td className="text-muted-foreground">{location || "—"}</td>
                  <td>
                    <div className="flex max-w-[180px] flex-wrap gap-1">
                      {candidate.skills.slice(0, 3).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-[10px]">
                          {skill}
                        </Badge>
                      ))}
                      {candidate.skills.length > 3 && (
                        <Badge variant="outline" className="text-[10px]">
                          +{candidate.skills.length - 3}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td>
                    {singleMatch ? (
                      <div className="flex items-center gap-2">
                        <MatchScoreRing
                          score={singleMatch.matchScore}
                          size={40}
                          strokeWidth={3}
                          showLabel={false}
                        />
                        <div className="min-w-0">
                          <p className={cn("text-xs font-medium", getScoreColour(singleMatch.matchScore).text)}>
                            {singleMatch.matchScore}%
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {getScoreColour(singleMatch.matchScore).label}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                            {singleMatch.jobTitle}
                          </p>
                        </div>
                      </div>
                    ) : matchSummary &&
                      matchSummary.analysedApplicationCount > 1 ? (
                      <Link
                        href={`/candidates/${candidate.id}#applications`}
                        className="text-xs text-primary hover:underline"
                      >
                        View {matchSummary.analysedApplicationCount} matches
                      </Link>
                    ) : matchSummary?.hasAnalysedApplications ? (
                      <Link
                        href={`/candidates/${candidate.id}#applications`}
                        className="text-xs text-primary hover:underline"
                      >
                        View matches
                      </Link>
                    ) : (
                      <div className="flex items-center gap-2">
                        <MatchScoreRing score={null} size={40} strokeWidth={3} showLabel={false} />
                        <span className="text-xs text-muted-foreground">
                          {getScoreColour(null).label}
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    {canChangeStage ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Change stage for ${name}`}
                            disabled={stageMutation.isPending}
                            className="rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                          >
                            <CandidateStageDisplay candidate={candidate} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {CANDIDATE_STAGES.map((stage) => (
                            <DropdownMenuItem
                              key={stage}
                              disabled={
                                stage === stageTarget.currentStage ||
                                stageMutation.isPending
                              }
                              onClick={() =>
                                stageMutation.mutate({
                                  candidate,
                                  stage: stage as CandidateStage,
                                })
                              }
                            >
                              {pipelineStageLabel(stage)}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <CandidateStageDisplay candidate={candidate} />
                    )}
                  </td>
                  <td className="text-muted-foreground">{formatDate(candidate.createdAt)}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => setQuickViewCandidate(candidate)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Quick view
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/candidates/${candidate.id}`}>View profile</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/candidates/${candidate.id}#ai-job-match`}>
                              <Sparkles className="mr-2 h-4 w-4" />
                              Analyse job match
                            </Link>
                          </DropdownMenuItem>
                          <PermissionGate permission="MANAGE_CANDIDATES">
                            <DropdownMenuItem asChild>
                              <Link href={`/candidates/${candidate.id}/edit`}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </Link>
                            </DropdownMenuItem>
                          </PermissionGate>
                          <PermissionGate permission="DELETE_CANDIDATES">
                            <>
                              <DropdownMenuSeparator />
                              <DeleteCandidateDialog
                                candidateId={candidate.id}
                                candidateName={name}
                                trigger={
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onSelect={(e) => e.preventDefault()}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                }
                              />
                            </>
                          </PermissionGate>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <CandidateQuickViewDialog
        candidate={quickViewCandidate}
        open={Boolean(quickViewCandidate)}
        onOpenChange={(open) => {
          if (!open) setQuickViewCandidate(null);
        }}
      />
    </>
  );
}

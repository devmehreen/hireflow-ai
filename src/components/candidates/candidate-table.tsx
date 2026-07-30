"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { CandidateStage } from "@prisma/client";
import { StageBadge } from "@/components/candidates/stage-badge";
import { DeleteCandidateDialog } from "@/components/candidates/delete-candidate-dialog";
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
import { toast } from "@/hooks/use-toast";

interface CandidateTableProps {
  candidates: CandidateWithMeta[];
}

export function CandidateTable({ candidates }: CandidateTableProps) {
  const queryClient = useQueryClient();

  const stageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: CandidateStage }) =>
      apiFetch(`/api/candidates/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ currentStage: stage }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      toast({ title: "Stage updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update stage", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card shadow-soft">
      <table className="data-table min-w-[960px]">
        <thead>
          <tr>
            <th>Name</th>
            <th>Applied role</th>
            <th>Contact</th>
            <th>Location</th>
            <th>Skills</th>
            <th>Stage</th>
            <th>Added</th>
            <th className="w-12" />
          </tr>
        </thead>
        <tbody>
          {candidates.map((candidate) => {
            const name = candidateFullName(candidate);
            const location = formatLocation(candidate);

            return (
              <tr key={candidate.id}>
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
                <td>{candidate.appliedRole ?? "—"}</td>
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
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Change stage for ${name}`}
                        disabled={stageMutation.isPending}
                        className="rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                      >
                        <StageBadge stage={candidate.currentStage} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {CANDIDATE_STAGES.map((stage) => (
                        <DropdownMenuItem
                          key={stage}
                          disabled={
                            stage === candidate.currentStage || stageMutation.isPending
                          }
                          onClick={() =>
                            stageMutation.mutate({
                              id: candidate.id,
                              stage: stage as CandidateStage,
                            })
                          }
                        >
                          {pipelineStageLabel(stage)}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
                <td className="text-muted-foreground">{formatDate(candidate.createdAt)}</td>
                <td>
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
                        <Link href={`/candidates/${candidate.id}/edit`}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Link>
                      </DropdownMenuItem>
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
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

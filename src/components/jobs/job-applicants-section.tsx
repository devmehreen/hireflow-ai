"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Users } from "lucide-react";
import { StageBadge } from "@/components/candidates/stage-badge";
import { ScoreBadge } from "@/components/shared/score-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ApplicantCompareCheckbox,
  CompareCandidatesBar,
  useApplicantSelection,
} from "@/components/jobs/compare-candidates-bar";
import {
  COMPARISON_MAX_CANDIDATES,
} from "@/lib/validations/candidate-comparison";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AddCandidateToJobDialog,
  AddNewCandidateToJobButton,
} from "@/components/jobs/add-candidate-to-job-dialog";
import { apiFetch } from "@/lib/api/client";
import { formatDate, pipelineStageLabel } from "@/lib/utils";
import { APPLICATION_STAGES } from "@/features/applications/types";
import { candidateFullName } from "@/features/candidates/types";
import { toast } from "@/hooks/use-toast";

export interface JobApplicant {
  id: string;
  stage: string;
  aiScore: number | null;
  jobMatchScore?: number | null;
  appliedAt: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    currentJobTitle: string | null;
    source: string | null;
  };
}

interface JobApplicantsSectionProps {
  jobId: string;
  jobTitle: string;
  applications: JobApplicant[];
  isLoading?: boolean;
}

export function JobApplicantsSection({
  jobId,
  jobTitle,
  applications,
  isLoading = false,
}: JobApplicantsSectionProps) {
  const queryClient = useQueryClient();
  const {
    selectedCandidateIds,
    setSelectedCandidateIds,
    toggleCandidate,
  } = useApplicantSelection();

  const stageMutation = useMutation({
    mutationFn: ({
      applicationId,
      stage,
    }: {
      applicationId: string;
      stage: string;
    }) =>
      apiFetch(`/api/applications/${applicationId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage }),
      }),
    onSuccess: () => {
      toast({ title: "Application stage updated", variant: "success" });
      queryClient.invalidateQueries({ queryKey: ["job-applications", jobId] });
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["candidate"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["candidate-stats"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to update stage",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const appliedCandidateIds = applications.map((app) => app.candidate.id);

  return (
    <Card className="surface-card">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>Applicants</CardTitle>
          <CardDescription>
            {applications.length} total application
            {applications.length !== 1 ? "s" : ""}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <AddCandidateToJobDialog
            jobId={jobId}
            jobTitle={jobTitle}
            appliedCandidateIds={appliedCandidateIds}
          />
          <AddNewCandidateToJobButton jobId={jobId} />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No applicants yet"
            description="Add an existing candidate or create a new candidate for this role."
            compact
            className="py-8"
          />
        ) : (
          <div className="space-y-3">
            {applications.map((application) => {
              const name = candidateFullName(application.candidate);
              const isSelected = selectedCandidateIds.includes(
                application.candidate.id
              );
              const selectionFull =
                selectedCandidateIds.length >= COMPARISON_MAX_CANDIDATES &&
                !isSelected;

              return (
                <div
                  key={application.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/60 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <ApplicantCompareCheckbox
                      candidateId={application.candidate.id}
                      candidateName={name}
                      checked={isSelected}
                      disabled={selectionFull}
                      onCheckedChange={(candidateId, checked) => {
                        if (checked) toggleCandidate(candidateId);
                        else
                          setSelectedCandidateIds((current) =>
                            current.filter((id) => id !== candidateId)
                          );
                      }}
                    />
                    <div className="min-w-0">
                    <Link
                      href={`/candidates/${application.candidate.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {application.candidate.currentJobTitle ?? "No current title"}
                      {application.candidate.source
                        ? ` · ${application.candidate.source}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Applied {formatDate(application.appliedAt)}
                    </p>
                  </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:pl-0 pl-7">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Change stage for ${name}`}
                          disabled={stageMutation.isPending}
                          className="rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                        >
                          <StageBadge stage={application.stage} className="text-xs" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {APPLICATION_STAGES.map((item) => (
                          <DropdownMenuItem
                            key={item}
                            disabled={application.stage === item}
                            onClick={() =>
                              stageMutation.mutate({
                                applicationId: application.id,
                                stage: item,
                              })
                            }
                          >
                            {pipelineStageLabel(item)}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    {application.jobMatchScore != null && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Job match
                        </span>
                        <ScoreBadge
                          score={application.jobMatchScore}
                          showLabel={false}
                          className="text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {applications.length >= 2 && (
              <CompareCandidatesBar
                jobId={jobId}
                selectedCandidateIds={selectedCandidateIds}
                onSelectionChange={setSelectedCandidateIds}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

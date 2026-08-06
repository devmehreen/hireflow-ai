"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, UserPlus } from "lucide-react";
import { JobSelector } from "@/components/jobs/job-selector";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api/client";
import { APPLICATION_STAGES } from "@/features/applications/types";
import { CANDIDATE_SOURCES } from "@/features/candidates/types";
import { pipelineStageLabel } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface LinkCandidateToJobDialogProps {
  candidateId: string;
  candidateName: string;
  appliedJobIds?: string[];
  preferredJobId?: string | null;
  trigger?: React.ReactNode;
}

export function LinkCandidateToJobDialog({
  candidateId,
  candidateName,
  appliedJobIds = [],
  preferredJobId,
  trigger,
}: LinkCandidateToJobDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [jobId, setJobId] = useState<string | undefined>(
    preferredJobId ?? undefined
  );
  const [stage, setStage] = useState<string>("APPLIED");
  const [source, setSource] = useState<string>("");

  const excludeJobIds = useMemo(() => appliedJobIds, [appliedJobIds]);

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/applications", {
        method: "POST",
        body: JSON.stringify({
          candidateId,
          jobId,
          stage,
          ...(source ? { source } : {}),
        }),
      }),
    onSuccess: () => {
      toast({
        title: "Candidate linked to job",
        description: `${candidateName} was added to the selected role.`,
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["candidate", candidateId] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["job-applications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      setOpen(false);
      setJobId(undefined);
      setStage("APPLIED");
      setSource("");
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to link candidate",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="outline" size="sm">
            <UserPlus className="h-4 w-4" />
            Add to job
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to existing job</DialogTitle>
          <DialogDescription>
            Link {candidateName} to an open role in your organisation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <JobSelector
            value={jobId}
            onValueChange={setJobId}
            excludeJobIds={excludeJobIds}
            preferredJobId={preferredJobId}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="link-stage">Application stage</Label>
              <Select value={stage} onValueChange={setStage}>
                <SelectTrigger id="link-stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICATION_STAGES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {pipelineStageLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="link-source">Source</Label>
              <Select value={source || "none"} onValueChange={(value) => setSource(value === "none" ? "" : value)}>
                <SelectTrigger id="link-source">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {CANDIDATE_SOURCES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!jobId || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            )}
            Link to job
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

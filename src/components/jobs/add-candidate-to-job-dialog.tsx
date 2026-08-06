"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, UserPlus } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { candidateFullName, CANDIDATE_SOURCES } from "@/features/candidates/types";
import { APPLICATION_STAGES } from "@/features/applications/types";
import { pipelineStageLabel } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface CandidateOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  currentJobTitle: string | null;
  _count?: { applications: number };
}

interface AddCandidateToJobDialogProps {
  jobId: string;
  jobTitle: string;
  appliedCandidateIds: string[];
}

export function AddCandidateToJobDialog({
  jobId,
  jobTitle,
  appliedCandidateIds,
}: AddCandidateToJobDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    null
  );
  const [stage, setStage] = useState<string>("APPLIED");
  const [source, setSource] = useState<string>("");

  const { data, isLoading } = useQuery({
    queryKey: ["candidates", "job-add", search],
    queryFn: () =>
      apiFetch<{ candidates: CandidateOption[] }>(
        `/api/candidates${buildQuery({ search: search || undefined, limit: 50 })}`
      ),
    enabled: open,
  });

  const availableCandidates = useMemo(
    () =>
      (data?.candidates ?? []).filter(
        (candidate) => !appliedCandidateIds.includes(candidate.id)
      ),
    [appliedCandidateIds, data?.candidates]
  );

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/applications", {
        method: "POST",
        body: JSON.stringify({
          candidateId: selectedCandidateId,
          jobId,
          stage,
          ...(source ? { source } : {}),
        }),
      }),
    onSuccess: () => {
      toast({
        title: "Candidate added",
        description: "The application has been created for this job.",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["job-applications", jobId] });
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["candidate-stats"] });
      setOpen(false);
      setSelectedCandidateId(null);
      setSearch("");
      setStage("APPLIED");
      setSource("");
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to add candidate",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setSelectedCandidateId(null);
      setSearch("");
      setStage("APPLIED");
      setSource("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlus className="h-4 w-4" aria-hidden />
          Add candidate
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add candidate to job</DialogTitle>
          <DialogDescription>
            Link an existing candidate from your organisation to {jobTitle}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="candidate-search">Search candidates</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="candidate-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, email, or role..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border/60 p-2">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : availableCandidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No available candidates found.
              </p>
            ) : (
              availableCandidates.map((candidate) => {
                const name = candidateFullName(candidate);
                const isSelected = selectedCandidateId === candidate.id;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setSelectedCandidateId(candidate.id)}
                    className={`flex w-full flex-col rounded-lg border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-transparent hover:bg-muted/40"
                    }`}
                  >
                    <span className="text-sm font-medium">{name}</span>
                    <span className="text-xs text-muted-foreground">
                      {candidate.email ?? "No email"}
                      {(candidate._count?.applications ?? 0) === 0
                        ? " · Talent pool"
                        : ""}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="application-stage">Starting stage</Label>
              <Select value={stage} onValueChange={setStage}>
                <SelectTrigger id="application-stage">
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
              <Label htmlFor="application-source">Source (optional)</Label>
              <Select
                value={source || "none"}
                onValueChange={(value) =>
                  setSource(value === "none" ? "" : value)
                }
              >
                <SelectTrigger id="application-source">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not specified</SelectItem>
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
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!selectedCandidateId || createMutation.isPending}
            aria-busy={createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Adding…
              </>
            ) : (
              "Add to job"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddNewCandidateToJobButton({ jobId }: { jobId: string }) {
  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={`/candidates/new?jobId=${encodeURIComponent(jobId)}`}>
        <Plus className="h-4 w-4" aria-hidden />
        Add new candidate
      </Link>
    </Button>
  );
}

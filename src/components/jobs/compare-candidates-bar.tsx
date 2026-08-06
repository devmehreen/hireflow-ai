"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GitCompareArrows } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  COMPARISON_MAX_CANDIDATES,
  COMPARISON_MIN_CANDIDATES,
} from "@/lib/validations/candidate-comparison";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface CompareCandidatesBarProps {
  jobId: string;
  selectedCandidateIds: string[];
  onSelectionChange: (candidateIds: string[]) => void;
  className?: string;
}

export function CompareCandidatesBar({
  jobId,
  selectedCandidateIds,
  onSelectionChange,
  className,
}: CompareCandidatesBarProps) {
  const router = useRouter();
  const canCompare = selectedCandidateIds.length >= COMPARISON_MIN_CANDIDATES;

  function handleCompare() {
    if (!canCompare) return;
    router.push(
      `/jobs/${jobId}/compare?candidateIds=${selectedCandidateIds.join(",")}`
    );
  }

  return (
    <div
      className={cn(
        "sticky bottom-4 z-20 flex flex-col gap-3 rounded-xl border border-border/70 bg-background/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="text-sm text-muted-foreground">
        {selectedCandidateIds.length === 0 ? (
          <span>Select 2–4 applicants to compare side by side.</span>
        ) : (
          <span>
            {selectedCandidateIds.length} of {COMPARISON_MAX_CANDIDATES} selected
            {selectedCandidateIds.length < COMPARISON_MIN_CANDIDATES
              ? ` · select at least ${COMPARISON_MIN_CANDIDATES}`
              : ""}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {selectedCandidateIds.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectionChange([])}
          >
            Clear selection
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          disabled={!canCompare}
          onClick={handleCompare}
        >
          <GitCompareArrows className="h-4 w-4" />
          Compare candidates
        </Button>
      </div>
    </div>
  );
}

export function useApplicantSelection(max = COMPARISON_MAX_CANDIDATES) {
  const [selectedCandidateIds, setSelectedCandidateIds] = React.useState<string[]>([]);

  function toggleCandidate(candidateId: string) {
    setSelectedCandidateIds((current) => {
      if (current.includes(candidateId)) {
        return current.filter((id) => id !== candidateId);
      }
      if (current.length >= max) {
        toast({
          title: "Selection limit reached",
          description: `You can compare up to ${max} candidates at a time.`,
          variant: "destructive",
        });
        return current;
      }
      return [...current, candidateId];
    });
  }

  function removeCandidate(candidateId: string) {
    setSelectedCandidateIds((current) =>
      current.filter((id) => id !== candidateId)
    );
  }

  return {
    selectedCandidateIds,
    setSelectedCandidateIds,
    toggleCandidate,
    removeCandidate,
  };
}

export function ApplicantCompareCheckbox({
  candidateId,
  candidateName,
  checked,
  disabled,
  onCheckedChange,
}: {
  candidateId: string;
  candidateName: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (candidateId: string, checked: boolean) => void;
}) {
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      onCheckedChange={(value) => onCheckedChange(candidateId, value === true)}
      aria-label={`Select ${candidateName} for comparison`}
      className="mt-1"
    />
  );
}

export function CompareLink({
  jobId,
  candidateIds,
  children,
  className,
}: {
  jobId: string;
  candidateIds: string[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={`/jobs/${jobId}/compare?candidateIds=${candidateIds.join(",")}`}
      className={className}
    >
      {children}
    </Link>
  );
}

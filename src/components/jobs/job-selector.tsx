"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { isJobLinkable } from "@/features/applications/linkable-job";
import { jobStatusLabel } from "@/features/applications/linkable-job";
import { cn } from "@/lib/utils";

export type JobSelectorOption = {
  id: string;
  title: string;
  status: string;
  department: string | null;
  location: string | null;
};

interface JobSelectorProps {
  value?: string;
  onValueChange: (jobId: string | undefined) => void;
  disabled?: boolean;
  excludeJobIds?: string[];
  preferredJobId?: string | null;
  label?: string;
  placeholder?: string;
}

function formatJobMeta(job: JobSelectorOption) {
  return [job.department, job.location].filter(Boolean).join(" · ");
}

export function JobSelector({
  value,
  onValueChange,
  disabled = false,
  excludeJobIds = [],
  preferredJobId,
  label = "Add to job",
  placeholder = "Select an existing job (optional)",
}: JobSelectorProps) {
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["jobs", "selector", search],
    queryFn: () =>
      apiFetch<{ jobs: JobSelectorOption[] }>(
        `/api/jobs${buildQuery({ search: search || undefined, limit: 50 })}`
      ),
  });

  const jobs = useMemo(() => {
    const items = (data?.jobs ?? []).filter((job) => !excludeJobIds.includes(job.id));
    return [...items].sort((left, right) => {
      if (left.id === preferredJobId) return -1;
      if (right.id === preferredJobId) return 1;
      if (isJobLinkable(left.status as never) && !isJobLinkable(right.status as never)) {
        return -1;
      }
      if (!isJobLinkable(left.status as never) && isJobLinkable(right.status as never)) {
        return 1;
      }
      return left.title.localeCompare(right.title);
    });
  }, [data?.jobs, excludeJobIds, preferredJobId]);

  return (
    <div className="space-y-2 sm:col-span-2">
      <Label htmlFor="job-selector-search">{label}</Label>
      <Input
        id="job-selector-search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
      />
      <div className="max-h-52 overflow-y-auto rounded-xl border border-border/80 bg-muted/10">
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex w-full items-center gap-2 border-b border-border/60 px-3 py-2.5 text-left text-sm hover:bg-muted/40",
            !value && "bg-muted/30"
          )}
          onClick={() => onValueChange(undefined)}
        >
          <Check className={cn("h-4 w-4 shrink-0", value ? "opacity-0" : "opacity-100")} />
          <span>Talent pool only</span>
        </button>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : jobs.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">No jobs found.</p>
        ) : (
          jobs.map((job) => {
            const selectable = isJobLinkable(job.status as never);
            return (
              <button
                key={job.id}
                type="button"
                disabled={disabled || !selectable}
                className={cn(
                  "flex w-full items-start gap-2 border-b border-border/40 px-3 py-2.5 text-left text-sm last:border-b-0",
                  selectable ? "hover:bg-muted/40" : "cursor-not-allowed opacity-60",
                  value === job.id && "bg-muted/30"
                )}
                onClick={() => {
                  if (!selectable) return;
                  onValueChange(job.id);
                }}
              >
                <Check
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    value === job.id ? "opacity-100" : "opacity-0"
                  )}
                />
                <span className="min-w-0">
                  <span className="block font-medium">{job.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {jobStatusLabel(job.status as never)}
                    {formatJobMeta(job) ? ` · ${formatJobMeta(job)}` : ""}
                    {!selectable ? " · Not selectable" : ""}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Only open jobs can be linked. Draft, closed, and archived jobs are shown as disabled.
      </p>
    </div>
  );
}

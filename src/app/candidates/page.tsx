"use client";

import { Suspense, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Search, UserCircle, X } from "lucide-react";
import { CandidateTable } from "@/components/candidates/candidate-table";
import { PermissionGate } from "@/components/auth/permission-gate";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { pipelineStageLabel } from "@/lib/utils";
import {
  CANDIDATE_SOURCES,
  CANDIDATE_STAGES,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import type { CandidateStage } from "@prisma/client";

function CandidatesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const stage = searchParams.get("stage") ?? "";
  const appliedRole = searchParams.get("role") ?? "";
  const source = searchParams.get("source") ?? "";

  const debouncedSearch = useDebouncedValue(search, 300);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      }
      router.replace(`/candidates?${params.toString()}`, { scroll: false });
    },
    [router, searchParams]
  );

  const queryString = useMemo(
    () =>
      buildQuery({
        search: debouncedSearch || undefined,
        stage: stage || undefined,
        appliedRole: appliedRole || undefined,
        source: source || undefined,
        limit: 100,
      }),
    [debouncedSearch, stage, appliedRole, source]
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["candidates", debouncedSearch, stage, appliedRole, source],
    queryFn: () =>
      apiFetch<{
        candidates: CandidateWithMeta[];
        pagination: { total: number };
      }>(`/api/candidates${queryString}`),
  });

  const hasFilters = Boolean(search || stage || appliedRole || source);
  const total = data?.pagination.total ?? 0;

  function clearFilters() {
    router.replace("/candidates", { scroll: false });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-heading">Candidates</h1>
          <p className="page-subheading">
            {isLoading
              ? "Loading candidates…"
              : `${total} candidate${total !== 1 ? "s" : ""} in your workspace`}
          </p>
        </div>
        <PermissionGate permission="MANAGE_CANDIDATES">
          <Button asChild>
            <Link href="/candidates/new">
              <Plus />
              Add Candidate
            </Link>
          </Button>
        </PermissionGate>
      </div>

      <div className="surface-card space-y-4 p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, email, role, location, skills…"
              value={search}
              onChange={(e) => updateParams({ search: e.target.value || null })}
              className="pl-9"
              aria-label="Search candidates"
            />
          </div>

          <Select
            value={stage || "all"}
            onValueChange={(v) => updateParams({ stage: v === "all" ? null : v })}
          >
            <SelectTrigger aria-label="Filter by stage">
              <SelectValue placeholder="All stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {CANDIDATE_STAGES.map((s) => (
                <SelectItem key={s} value={s}>
                  {pipelineStageLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={source || "all"}
            onValueChange={(v) => updateParams({ source: v === "all" ? null : v })}
          >
            <SelectTrigger aria-label="Filter by source">
              <SelectValue placeholder="All sources" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {CANDIDATE_SOURCES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            placeholder="Filter by applied role…"
            value={appliedRole}
            onChange={(e) => updateParams({ role: e.target.value || null })}
            className="sm:max-w-xs"
            aria-label="Filter by applied role"
          />
          {hasFilters && (
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4" />
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton showCharts={false} showStats={false} />
      ) : isError ? (
        <div className="surface-card flex flex-col items-center gap-4 p-10 text-center">
          <p className="text-destructive">
            {error instanceof Error
              ? error.message
              : "Failed to load candidates."}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : !data?.candidates.length ? (
        <EmptyState
          icon={UserCircle}
          title={hasFilters ? "No candidates match your filters" : "No candidates yet"}
          description={
            hasFilters
              ? "Try adjusting your search or filters."
              : "Add your first candidate to start building your talent pool."
          }
          action={
            hasFilters
              ? undefined
              : { label: "Add Candidate", href: "/candidates/new" }
          }
        />
      ) : (
        <CandidateTable candidates={data.candidates} />
      )}

      {isLoading && debouncedSearch !== search && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          Searching…
        </p>
      )}
    </div>
  );
}

export default function CandidatesPage() {
  return (
    <DashboardShell title="Candidates">
      <Suspense fallback={<LoadingSkeleton showCharts={false} showStats={false} />}>
        <CandidatesContent />
      </Suspense>
    </DashboardShell>
  );
}

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ScoreBadge } from "@/components/shared/score-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch } from "@/lib/api/client";
import { formatDate, formatRelativeTime, pipelineStageLabel } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import {
  buildComparisonFieldRows,
  filterComparisonRows,
  type ComparisonCandidateProfile,
  type ComparisonSummaryInsights,
} from "@/features/comparisons/comparison-utils";
import type { CandidateComparisonResult } from "@/lib/validations/candidate-comparison";
import {
  allCandidatesHaveJobMatch,
  buildJobMatchRecommendationView,
  getMatchLevelVariant,
  isComparisonCellDifferent,
  MATCH_LEVEL_LABELS,
  SUMMARY_EMPTY_MESSAGES,
} from "@/components/jobs/candidate-comparison-helpers";
import {
  exportComparisonCsv,
  exportComparisonPdf,
  hasComparisonExportData,
} from "@/lib/export/comparison-export";
import { cn } from "@/lib/utils";

interface ComparisonViewData {
  job: { id: string; title: string };
  candidateIds: string[];
  candidates: ComparisonCandidateProfile[];
  summary: ComparisonSummaryInsights;
  aiComparison: CandidateComparisonResult | null;
  aiComparisonCreatedAt: string | null;
  analysisResults?: Array<{
    candidateId: string;
    status: "reused" | "created" | "error";
    error?: { code: string; message: string };
  }>;
}

const RECOMMENDATION_LABELS: Record<string, string> = {
  strong_match: "Strong match",
  good_match: "Good match",
  partial_match: "Moderate match",
  weak_match: "Weak match",
};

function StringList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <span className="text-sm text-muted-foreground">None listed</span>;
  }
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item} className="text-sm leading-relaxed text-muted-foreground">
          {item}
        </li>
      ))}
    </ul>
  );
}

function ComparisonCell({
  value,
  highlight,
  warn,
  differs,
}: {
  value: string | string[] | null;
  highlight?: boolean;
  warn?: boolean;
  differs?: boolean;
}) {
  if (value == null || value === "") {
    return (
      <span className="text-sm italic text-muted-foreground">Not provided</span>
    );
  }

  const content = Array.isArray(value) ? (
    <StringList items={value} />
  ) : (
    <span
      className={cn(
        "text-sm leading-relaxed",
        highlight && "font-semibold text-primary",
        warn && "text-amber",
        !highlight && !warn && "text-foreground"
      )}
    >
      {value}
    </span>
  );

  return (
    <div
      className={cn(
        "rounded-md px-2 py-1.5",
        differs && "bg-primary/5 ring-1 ring-primary/10",
        warn && "border border-amber/30 bg-amber/5"
      )}
    >
      {content}
    </div>
  );
}

function SummaryInsightCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-[120px] flex-col rounded-lg border border-border/60 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="mt-2 flex-1 text-sm">{children}</div>
    </div>
  );
}

function SummaryStrip({
  summary,
  hasAnyJobMatch,
}: {
  summary: ComparisonSummaryInsights;
  hasAnyJobMatch: boolean;
}) {
  return (
    <Card className="surface-card border-primary/20">
      <CardHeader>
        <CardTitle>Comparison summary</CardTitle>
        <CardDescription>
          Key signals across selected applicants for this role
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SummaryInsightCard title="Highest match score">
          {summary.highestMatchScore ? (
            <p className="font-medium">
              {summary.highestMatchScore.candidateName} ·{" "}
              {summary.highestMatchScore.score}%
            </p>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              {SUMMARY_EMPTY_MESSAGES.highestMatchScore}
            </p>
          )}
        </SummaryInsightCard>

        <SummaryInsightCard title="Strongest technical fit">
          {summary.strongestTechnicalFit ? (
            <>
              <p className="font-medium">
                {summary.strongestTechnicalFit.candidateName}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {summary.strongestTechnicalFit.detail}
              </p>
            </>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              {SUMMARY_EMPTY_MESSAGES.strongestTechnicalFit}
            </p>
          )}
        </SummaryInsightCard>

        <SummaryInsightCard title="Strongest experience fit">
          {summary.strongestExperienceFit ? (
            <>
              <p className="font-medium">
                {summary.strongestExperienceFit.candidateName}
              </p>
              <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                {summary.strongestExperienceFit.detail}
              </p>
            </>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              {SUMMARY_EMPTY_MESSAGES.strongestExperienceFit}
            </p>
          )}
        </SummaryInsightCard>

        <SummaryInsightCard title="Most significant gaps">
          {summary.mostSignificantGaps.length > 0 ? (
            <ul className="space-y-1">
              {summary.mostSignificantGaps.map((gap) => (
                <li key={gap} className="text-muted-foreground">
                  {gap}
                </li>
              ))}
            </ul>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              {hasAnyJobMatch
                ? "No major shared gaps identified in the current analyses."
                : SUMMARY_EMPTY_MESSAGES.mostSignificantGaps}
            </p>
          )}
        </SummaryInsightCard>

        <SummaryInsightCard title="Requires further review">
          {summary.requiresFurtherReview.length > 0 ? (
            <ul className="space-y-2">
              {summary.requiresFurtherReview.map((item) => (
                <li key={item.candidateId}>
                  <span className="font-medium">{item.candidateName}</span>
                  <span className="text-muted-foreground"> — {item.reason}</span>
                </li>
              ))}
            </ul>
          ) : hasAnyJobMatch ? (
            <p className="leading-relaxed text-muted-foreground">
              {SUMMARY_EMPTY_MESSAGES.requiresFurtherReviewComplete}
            </p>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              {SUMMARY_EMPTY_MESSAGES.requiresFurtherReview}
            </p>
          )}
        </SummaryInsightCard>
      </CardContent>
    </Card>
  );
}

function JobMatchRecommendationCard({
  recommendation,
}: {
  recommendation: NonNullable<ReturnType<typeof buildJobMatchRecommendationView>>;
}) {
  const { recommendedCandidate } = recommendation;

  return (
    <Card className="surface-card border-emerald/20 bg-emerald/[0.03]">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>AI Recommendation</CardTitle>
          <Badge variant="outline" className="capitalize">
            {recommendation.confidence} confidence
          </Badge>
          {recommendedCandidate.jobMatch && (
            <Badge variant={getMatchLevelVariant(recommendedCandidate.jobMatch.recommendation)}>
              {MATCH_LEVEL_LABELS[recommendedCandidate.jobMatch.recommendation] ??
                "Analysis available"}
            </Badge>
          )}
        </div>
        <CardDescription>
          Based on completed job-match analyses for all selected candidates
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Recommended candidate
          </p>
          <Link
            href={`/candidates/${recommendedCandidate.candidateId}`}
            className="mt-2 inline-block text-lg font-semibold text-primary hover:underline"
          >
            {recommendedCandidate.fullName}
          </Link>
          {recommendedCandidate.jobMatch && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ScoreBadge score={recommendedCandidate.jobMatch.matchScore} />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Overall reasoning
            </p>
            <ul className="mt-2 space-y-2">
              {recommendation.reasoning.map((item) => (
                <li
                  key={item}
                  className="flex gap-2 text-sm leading-relaxed text-muted-foreground"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Key strengths
            </p>
            <StringList items={recommendation.keyStrengths} />
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Biggest concern
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {recommendation.biggestConcern}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function JobMatchRecommendationPlaceholder() {
  return (
    <Card className="surface-card border-dashed">
      <CardHeader>
        <CardTitle>AI Recommendation</CardTitle>
        <CardDescription>
          Generate AI job-match analyses for all selected candidates to unlock AI
          recommendations.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function CandidateAnalysisStatus({
  candidate,
  isAnalysing,
  errorMessage,
}: {
  candidate: ComparisonCandidateProfile;
  isAnalysing: boolean;
  errorMessage?: string;
}) {
  if (isAnalysing) {
    return (
      <Badge variant="secondary" className="gap-1 text-[10px]">
        <Loader2 className="h-3 w-3 animate-spin" />
        Analysing against this job…
      </Badge>
    );
  }

  if (errorMessage) {
    return (
      <Badge variant="destructive" className="text-[10px]">
        Analysis failed
      </Badge>
    );
  }

  if (candidate.jobMatch) {
    return (
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="success" className="text-[10px]">
          Analysis available
        </Badge>
        <Badge
          variant={getMatchLevelVariant(candidate.jobMatch.recommendation)}
          className="text-[10px]"
        >
          {MATCH_LEVEL_LABELS[candidate.jobMatch.recommendation] ?? "Match"}
        </Badge>
      </div>
    );
  }

  return (
    <ScoreBadge score={null} className="text-[10px]" />
  );
}

function CandidateHeaderCard({
  candidate,
  highestScoreId,
  isAnalysing,
  errorMessage,
  onRetry,
  onRemove,
}: {
  candidate: ComparisonCandidateProfile;
  highestScoreId?: string;
  isAnalysing: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex h-full min-h-[220px] flex-col rounded-lg border border-border/60 bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href={`/candidates/${candidate.candidateId}`}
            className="break-words text-base font-semibold leading-snug text-primary hover:underline"
          >
            {candidate.fullName}
          </Link>
          <p className="mt-2 text-sm text-foreground">
            {candidate.currentJobTitle ?? "No current title listed"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Applied {formatDate(candidate.appliedAt)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {candidate.location ?? "Location not listed"}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label={`Remove ${candidate.fullName} from comparison`}
          onClick={onRemove}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mt-4 space-y-3">
        <CandidateAnalysisStatus
          candidate={candidate}
          isAnalysing={isAnalysing}
          errorMessage={errorMessage}
        />

        {candidate.jobMatch ? (
          <ScoreBadge
            score={candidate.jobMatch.matchScore}
            className={cn(
              candidate.candidateId === highestScoreId &&
                "ring-2 ring-primary/30"
            )}
          />
        ) : isAnalysing ? (
          <p className="text-xs text-muted-foreground">
            Analysing against this job…
          </p>
        ) : errorMessage ? (
          <div className="space-y-2">
            <p className="text-xs text-destructive">{errorMessage}</p>
            {onRetry && (
              <Button size="sm" variant="outline" onClick={onRetry}>
                Retry analysis
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AiComparisonPanel({
  comparison,
  candidates,
}: {
  comparison: CandidateComparisonResult;
  candidates: ComparisonCandidateProfile[];
}) {
  const candidateNameById = new Map(
    candidates.map((candidate) => [candidate.candidateId, candidate.fullName])
  );

  return (
    <Card className="surface-card">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>AI comparison ranking</CardTitle>
          <Badge variant="outline" className="capitalize">
            {comparison.confidence} confidence
          </Badge>
        </div>
        <CardDescription>
          Cross-candidate ranking for recruiter decision support — not an automatic
          hiring decision
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm leading-relaxed">{comparison.recommendation}</p>

        <div>
          <h3 className="text-sm font-semibold">Ranking</h3>
          <ol className="mt-3 space-y-3">
            {comparison.ranking
              .slice()
              .sort((a, b) => a.rank - b.rank)
              .map((entry) => (
                <li
                  key={entry.candidateId}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">#{entry.rank}</Badge>
                    <span className="font-medium">
                      {candidateNameById.get(entry.candidateId) ?? entry.candidateId}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{entry.reason}</p>
                </li>
              ))}
          </ol>
        </div>

        {comparison.keyTradeOffs.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">Key trade-offs</h3>
            <ul className="mt-2 space-y-1.5">
              {comparison.keyTradeOffs.map((item) => (
                <li key={item} className="text-sm text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {comparison.interviewRecommendations.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">Interview recommendations</h3>
            <div className="mt-3 space-y-3">
              {comparison.interviewRecommendations.map((item) => (
                <div
                  key={item.candidateId}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <p className="font-medium">
                    {candidateNameById.get(item.candidateId) ?? item.candidateId}
                  </p>
                  <StringList items={item.focusAreas} />
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface CandidateComparisonViewProps {
  jobId: string;
  candidateIds: string[];
}

export function CandidateComparisonView({
  jobId,
  candidateIds,
}: CandidateComparisonViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hideIdentical, setHideIdentical] = useState(false);
  const [showDifferencesOnly, setShowDifferencesOnly] = useState(false);
  const [sortByScore, setSortByScore] = useState(true);
  const [analysisErrors, setAnalysisErrors] = useState<Record<string, string>>(
    {}
  );
  const [analysingCandidateIds, setAnalysingCandidateIds] = useState<string[]>(
    []
  );
  const autoAnalyseStartedRef = useRef(false);
  const candidateIdsKey = candidateIds.join(",");

  useEffect(() => {
    autoAnalyseStartedRef.current = false;
    setAnalysisErrors({});
    setAnalysingCandidateIds([]);
  }, [candidateIdsKey]);

  const queryKey = ["job-comparison", jobId, candidateIds.join(",")];

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await apiFetch<{
        success: boolean;
        data: ComparisonViewData;
        error?: { message: string };
      }>(`/api/jobs/${jobId}/compare?candidateIds=${candidateIds.join(",")}`);

      if (!response.success) {
        throw new Error(response.error?.message ?? "Failed to load comparison");
      }

      return response.data;
    },
    enabled: candidateIds.length >= 2,
  });

  const ensureAnalysesMutation = useMutation({
    mutationFn: (payload: { candidateId?: string; regenerate?: boolean }) =>
      apiFetch<{
        success: boolean;
        data: ComparisonViewData;
        error?: { message: string };
      }>(`/api/jobs/${jobId}/compare/analyse`, {
        method: "POST",
        body: JSON.stringify({
          candidateIds,
          candidateId: payload.candidateId,
          regenerate: payload.regenerate ?? false,
        }),
      }).then((response) => {
        if (!response.success) {
          throw new Error(
            response.error?.message ?? "Failed to analyse candidates for this job"
          );
        }
        return response.data;
      }),
    onMutate: (payload) => {
      if (payload.candidateId) {
        setAnalysingCandidateIds([payload.candidateId]);
        setAnalysisErrors((current) => {
          const next = { ...current };
          delete next[payload.candidateId!];
          return next;
        });
        return;
      }

      const pendingIds =
        data?.candidates
          .filter((candidate) => !candidate.jobMatch)
          .map((candidate) => candidate.candidateId) ?? candidateIds;
      setAnalysingCandidateIds(pendingIds);
    },
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result);
      const errors: Record<string, string> = {};
      for (const item of result.analysisResults ?? []) {
        if (item.status === "error" && item.error?.message) {
          errors[item.candidateId] = item.error.message;
        }
      }
      setAnalysisErrors(errors);
      setAnalysingCandidateIds([]);
    },
    onError: (err: Error) => {
      setAnalysingCandidateIds([]);
      toast({
        title: "Job-match analysis unavailable",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (!data || autoAnalyseStartedRef.current) return;

    const needsAnalysis = data.candidates.some(
      (candidate) => !candidate.jobMatch
    );
    if (!needsAnalysis) return;

    autoAnalyseStartedRef.current = true;
    ensureAnalysesMutation.mutate({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per loaded comparison set
  }, [data]);

  const generateMutation = useMutation({
    mutationFn: (regenerate: boolean) =>
      apiFetch<{
        success: boolean;
        data: ComparisonViewData;
        error?: { code: string; message: string };
      }>(`/api/jobs/${jobId}/compare`, {
        method: "POST",
        body: JSON.stringify({ candidateIds, regenerate }),
      }).then((response) => {
        if (!response.success) {
          throw new Error(response.error?.message ?? "Failed to generate comparison");
        }
        return response.data;
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result);
      toast({
        title: "AI comparison ready",
        description: "Review the ranking and trade-offs below.",
        variant: "success",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Analysis failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const displayedCandidates = useMemo(() => {
    if (!data?.candidates) return [];
    const list = [...data.candidates];
    if (sortByScore) {
      list.sort(
        (a, b) => (b.jobMatch?.matchScore ?? -1) - (a.jobMatch?.matchScore ?? -1)
      );
    }
    return list;
  }, [data?.candidates, sortByScore]);

  const allRows = useMemo(() => {
    if (!displayedCandidates.length) return [];
    return buildComparisonFieldRows(displayedCandidates);
  }, [displayedCandidates]);

  const rows = useMemo(() => {
    return filterComparisonRows(allRows, {
      hideIdentical,
      showDifferencesOnly,
    });
  }, [allRows, hideIdentical, showDifferencesOnly]);

  const hasAnyJobMatch = displayedCandidates.some(
    (candidate) => candidate.jobMatch != null
  );

  const jobMatchRecommendation = useMemo(() => {
    if (!data) return null;
    return buildJobMatchRecommendationView(
      displayedCandidates,
      data.aiComparison
    );
  }, [data, displayedCandidates]);

  const highestScoreId = data?.summary.highestMatchScore?.candidateId;
  const canExport = hasComparisonExportData(displayedCandidates);
  const allCandidatesAnalysed = allCandidatesHaveJobMatch(displayedCandidates);
  const isAnalysingAny =
    ensureAnalysesMutation.isPending || analysingCandidateIds.length > 0;

  function retryAnalysis(candidateId: string) {
    ensureAnalysesMutation.mutate({ candidateId, regenerate: true });
  }

  function isCandidateAnalysing(candidateId: string) {
    return analysingCandidateIds.includes(candidateId);
  }

  function removeCandidate(candidateId: string) {
    const next = candidateIds.filter((id) => id !== candidateId);
    if (next.length < 2) {
      toast({
        title: "At least 2 candidates required",
        description: "Return to applicants to select more candidates.",
        variant: "destructive",
      });
      return;
    }
    router.push(`/jobs/${jobId}/compare?candidateIds=${next.join(",")}`);
  }

  function handleExportCsv() {
    if (!data || !canExport) return;
    exportComparisonCsv({
      jobTitle: data.job.title,
      candidates: displayedCandidates,
    });
    toast({ title: "CSV exported", variant: "success" });
  }

  function handleExportPdf() {
    if (!data || !canExport) return;
    exportComparisonPdf({
      jobTitle: data.job.title,
      candidates: displayedCandidates,
      aiComparison: data.aiComparison,
    });
    toast({ title: "PDF exported", variant: "success" });
  }

  if (candidateIds.length < 2) {
    return (
      <DashboardShell title="Compare candidates">
        <EmptyState
          icon={GitCompareArrows}
          title="Select at least 2 candidates"
          description="Choose 2 to 4 applicants from the job page to compare them for this role."
          action={{ label: "Back to job", href: `/jobs/${jobId}` }}
        />
      </DashboardShell>
    );
  }

  if (isLoading) {
    return (
      <DashboardShell title="Compare candidates">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  if (error || !data) {
    return (
      <DashboardShell title="Compare candidates">
        <EmptyState
          icon={GitCompareArrows}
          title="Unable to load comparison"
          description={
            error instanceof Error ? error.message : "Something went wrong."
          }
          action={{ label: "Back to job", href: `/jobs/${jobId}` }}
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={`Compare · ${data.job.title}`}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <Button variant="ghost" size="sm" asChild className="mb-3 -ml-2">
              <Link href={`/jobs/${jobId}`}>
                <ArrowLeft className="h-4 w-4" />
                Back to applicants
              </Link>
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">Compare Candidates</h1>
            <p className="mt-1 text-lg font-medium text-foreground">{data.job.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {displayedCandidates.length} candidate
              {displayedCandidates.length !== 1 ? "s" : ""} selected
              {data.aiComparisonCreatedAt && (
                <>
                  {" · "}
                  Last updated {formatRelativeTime(data.aiComparisonCreatedAt)}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => generateMutation.mutate(Boolean(data.aiComparison))}
              disabled={generateMutation.isPending || !allCandidatesAnalysed || isAnalysingAny}
              title={
                !allCandidatesAnalysed
                  ? "Complete job-match analysis for all candidates first"
                  : undefined
              }
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {data.aiComparison ? "Regenerate AI comparison" : "Generate AI comparison"}
            </Button>
            <Button
              variant="outline"
              onClick={handleExportPdf}
              disabled={!canExport}
              title={canExport ? "Export comparison as PDF" : "Nothing to export yet"}
            >
              <Download className="h-4 w-4" />
              Export PDF
            </Button>
            <Button
              variant="outline"
              onClick={handleExportCsv}
              disabled={!canExport}
              title={canExport ? "Export comparison as CSV" : "Nothing to export yet"}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>

        <SummaryStrip summary={data.summary} hasAnyJobMatch={hasAnyJobMatch} />

        {allCandidatesHaveJobMatch(displayedCandidates) && jobMatchRecommendation ? (
          <JobMatchRecommendationCard recommendation={jobMatchRecommendation} />
        ) : (
          <JobMatchRecommendationPlaceholder />
        )}

        <Card className="surface-card">
          <CardHeader className="gap-4 space-y-4">
            <div>
              <CardTitle>Side-by-side comparison</CardTitle>
              <CardDescription>
                Profile and AI job-match data for this role only
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="hide-identical"
                  checked={hideIdentical}
                  onCheckedChange={setHideIdentical}
                />
                <Label htmlFor="hide-identical" className="cursor-pointer">
                  Hide identical fields
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="differences-only"
                  checked={showDifferencesOnly}
                  onCheckedChange={setShowDifferencesOnly}
                />
                <Label htmlFor="differences-only" className="cursor-pointer">
                  Show only differences
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="sort-score"
                  checked={sortByScore}
                  onCheckedChange={setSortByScore}
                />
                <Label htmlFor="sort-score" className="cursor-pointer">
                  Sort by match score
                </Label>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="hidden min-w-[760px] lg:block">
              <div
                className="grid gap-x-4 gap-y-0"
                style={{
                  gridTemplateColumns: `180px repeat(${displayedCandidates.length}, minmax(200px, 1fr))`,
                }}
              >
                <div />
                {displayedCandidates.map((candidate) => (
                  <CandidateHeaderCard
                    key={candidate.candidateId}
                    candidate={candidate}
                    highestScoreId={highestScoreId}
                    isAnalysing={isCandidateAnalysing(candidate.candidateId)}
                    errorMessage={analysisErrors[candidate.candidateId]}
                    onRetry={() => retryAnalysis(candidate.candidateId)}
                    onRemove={() => removeCandidate(candidate.candidateId)}
                  />
                ))}

                {rows.map((row) => (
                  <div key={row.key} className="contents">
                    <div className="border-t border-border/60 py-4 pr-4 text-sm font-medium">
                      {row.label}
                    </div>
                    {row.values.map((value, index) => {
                      const candidate = displayedCandidates[index];
                      const isScoreRow = row.key === "matchScore";
                      const isMissingSkillsRow = row.key === "missingSkills";
                      const isExperienceRow = row.key === "experienceAssessment";
                      const displayValue =
                        row.key === "stage"
                          ? pipelineStageLabel(String(value ?? ""))
                          : row.key === "appliedAt" && value
                            ? formatDate(String(value))
                            : row.key === "recommendation" && value
                              ? RECOMMENDATION_LABELS[String(value)] ?? String(value)
                              : value;

                      return (
                        <div
                          key={`${row.key}-${candidate.candidateId}`}
                          className="border-t border-border/60 py-4"
                        >
                          <ComparisonCell
                            value={displayValue}
                            highlight={
                              isScoreRow &&
                              candidate.candidateId === highestScoreId
                            }
                            warn={
                              isMissingSkillsRow &&
                              Array.isArray(value) &&
                              value.length > 0
                            }
                            differs={isComparisonCellDifferent(row.values, index)}
                          />
                          {isExperienceRow &&
                            candidate.candidateId ===
                              data.summary.strongestExperienceFit?.candidateId && (
                              <Badge variant="secondary" className="mt-2 text-[10px]">
                                Strongest experience
                              </Badge>
                            )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 lg:hidden">
              {displayedCandidates.map((candidate) => (
                <Card key={candidate.candidateId} className="border-border/60">
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="break-words text-lg">
                          {candidate.fullName}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {candidate.currentJobTitle ?? "No current title listed"}
                        </CardDescription>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={() => removeCandidate(candidate.candidateId)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Applied {formatDate(candidate.appliedAt)}
                      {candidate.location ? ` · ${candidate.location}` : ""}
                    </div>
                    <CandidateAnalysisStatus
                      candidate={candidate}
                      isAnalysing={isCandidateAnalysing(candidate.candidateId)}
                      errorMessage={analysisErrors[candidate.candidateId]}
                    />
                    {candidate.jobMatch ? (
                      <ScoreBadge score={candidate.jobMatch.matchScore} />
                    ) : isCandidateAnalysing(candidate.candidateId) ? (
                      <p className="text-xs text-muted-foreground">
                        Analysing against this job…
                      </p>
                    ) : analysisErrors[candidate.candidateId] ? (
                      <div className="space-y-2">
                        <p className="text-xs text-destructive">
                          {analysisErrors[candidate.candidateId]}
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => retryAnalysis(candidate.candidateId)}
                        >
                          Retry analysis
                        </Button>
                      </div>
                    ) : null}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {rows.map((row) => {
                      const value = row.values[
                        displayedCandidates.findIndex(
                          (item) => item.candidateId === candidate.candidateId
                        )
                      ];
                      const displayValue =
                        row.key === "stage"
                          ? pipelineStageLabel(String(value ?? ""))
                          : row.key === "appliedAt" && value
                            ? formatDate(String(value))
                            : row.key === "recommendation" && value
                              ? RECOMMENDATION_LABELS[String(value)] ?? String(value)
                              : value;

                      return (
                        <div key={row.key}>
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            {row.label}
                          </p>
                          <div className="mt-1">
                            <ComparisonCell value={displayValue} />
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {data.aiComparison && (
          <AiComparisonPanel
            comparison={data.aiComparison}
            candidates={displayedCandidates}
          />
        )}
      </div>
    </DashboardShell>
  );
}

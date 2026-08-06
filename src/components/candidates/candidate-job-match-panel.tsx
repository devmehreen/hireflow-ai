"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { JobMatchResultCard } from "@/components/candidates/job-match-result-card";
import { JobMatchResultSkeleton } from "@/components/candidates/job-match-skeletons";
import {
  fetchLatestJobMatch,
  analyseJobMatch,
  type JobMatchAnalysisRecord,
} from "@/features/candidates/client";

interface CandidateJobMatchPanelProps {
  candidateId: string;
  candidateName: string;
  candidateEmail?: string | null;
  candidateRole?: string | null;
}

export function CandidateJobMatchPanel({
  candidateId,
  candidateName,
  candidateEmail,
  candidateRole,
}: CandidateJobMatchPanelProps) {
  const [jobDescription, setJobDescription] = useState("");
  const [analysing, setAnalysing] = useState(false);
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JobMatchAnalysisRecord | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadLatest() {
      setLoadingLatest(true);
      try {
        const latest = await fetchLatestJobMatch(candidateId);
        if (!cancelled && latest) {
          setResult(latest);
          setJobDescription(latest.jobDescription);
        }
      } catch {
        // No saved analysis yet is fine.
      } finally {
        if (!cancelled) setLoadingLatest(false);
      }
    }

    loadLatest();
    return () => {
      cancelled = true;
    };
  }, [candidateId]);

  async function handleAnalyse() {
    if (!jobDescription.trim() || analysing) return;

    setAnalysing(true);
    setError(null);

    try {
      const data = await analyseJobMatch(candidateId, jobDescription);
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Job match analysis failed. Please try again."
      );
    } finally {
      setAnalysing(false);
    }
  }

  return (
    <Card id="ai-job-match" className="surface-card scroll-mt-6 border-primary/20">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden />
          AI job match
        </CardTitle>
        <CardDescription className="leading-relaxed">
          Compare this candidate against a job description and receive a structured
          fit score with recruiter-ready insights.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-2">
        <div className="space-y-2">
          <Label htmlFor={`job-description-${candidateId}`}>Job description</Label>
          <Textarea
            id={`job-description-${candidateId}`}
            placeholder="Paste the role requirements, responsibilities, and preferred qualifications..."
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            rows={6}
            disabled={analysing}
            className="min-h-[120px] resize-y"
            aria-describedby={!result && !loadingLatest ? "job-match-empty-hint" : undefined}
          />
        </div>

        <Button
          type="button"
          className="h-9 min-w-[10rem]"
          disabled={!jobDescription.trim() || analysing || loadingLatest}
          onClick={handleAnalyse}
          aria-busy={analysing}
        >
          {analysing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Analysing job match…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden />
              Analyse job match
            </>
          )}
        </Button>

        {loadingLatest && !result && <JobMatchResultSkeleton />}

        {analysing && <JobMatchResultSkeleton />}

        {error && (
          <div role="alert" className="space-y-2 animate-in fade-in-0 duration-200">
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              disabled={analysing || !jobDescription.trim()}
              onClick={handleAnalyse}
            >
              Retry analysis
            </Button>
          </div>
        )}

        {result && !analysing && (
          <JobMatchResultCard
            candidateId={candidateId}
            candidateName={candidateName}
            candidateEmail={candidateEmail}
            candidateRole={candidateRole}
            result={result}
            onRunAgain={handleAnalyse}
            analysing={analysing}
            onInterviewQuestionsChange={(questions) =>
              setResult((prev) => (prev ? { ...prev, interviewQuestions: questions } : prev))
            }
          />
        )}

        {!result && !loadingLatest && !error && (
          <div id="job-match-empty-hint">
            <EmptyState
              icon={Sparkles}
              title="No AI assessment yet"
              description="Paste a job description above and run Analyse job match to receive a fit score, strengths, gaps, and interview guidance."
              compact
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

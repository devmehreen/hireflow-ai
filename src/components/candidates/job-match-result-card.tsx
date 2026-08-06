"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { MatchScoreRing } from "@/components/candidates/match-score-ring";
import { JobMatchScoreBreakdown } from "@/components/candidates/job-match-score-breakdown";
import { JobMatchInterviewSection } from "@/components/candidates/job-match-interview-section";
import { JobMatchEmailDialog } from "@/components/candidates/job-match-email-dialog";
import { JobMatchQuickActions } from "@/components/candidates/job-match-quick-actions";
import { JobMatchInfoCard } from "@/components/candidates/job-match-info-card";
import { exportHiringReportPdf } from "@/lib/export/hiring-report-pdf";
import {
  fetchInterviewQuestions,
  generateInterviewQuestions,
  generateRecruiterEmail,
  type JobMatchAnalysisRecord,
} from "@/features/candidates/client";
import {
  inferJobMatchConfidence,
  type JobMatchInterviewQuestions,
  type JobMatchRecommendation,
  type RecruiterEmail,
  type RecruiterEmailTemplate,
} from "@/lib/validations/job-match";
import { toast } from "@/hooks/use-toast";

const RECOMMENDATION_LABELS: Record<JobMatchRecommendation, string> = {
  strong_match: "Strong match",
  good_match: "Good match",
  partial_match: "Moderate match",
  weak_match: "Weak match",
};

const CONFIDENCE_LABELS = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
} as const;

const CONFIDENCE_VARIANTS = {
  high: "default",
  medium: "secondary",
  low: "outline",
} as const;

interface JobMatchResultCardProps {
  candidateId: string;
  candidateName: string;
  candidateEmail?: string | null;
  candidateRole?: string | null;
  result: JobMatchAnalysisRecord;
  onRunAgain: () => void;
  analysing: boolean;
  onInterviewQuestionsChange?: (questions: JobMatchInterviewQuestions | null) => void;
}

function BulletList({ items, emptyMessage }: { items: string[]; emptyMessage: string }) {
  if (items.length === 0) {
    return <p className="text-sm leading-relaxed text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function SkillBadges({ skills }: { skills: string[] }) {
  if (skills.length === 0) {
    return <p className="text-sm text-muted-foreground">None identified</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {skills.map((skill) => (
        <Badge
          key={skill}
          variant="secondary"
          className="whitespace-nowrap px-2.5 py-0.5 text-xs font-normal"
        >
          {skill}
        </Badge>
      ))}
    </div>
  );
}

export function JobMatchResultCard({
  candidateId,
  candidateName,
  candidateEmail,
  candidateRole,
  result,
  onRunAgain,
  analysing,
  onInterviewQuestionsChange,
}: JobMatchResultCardProps) {
  const analysis = result.analysis;
  const confidence = inferJobMatchConfidence(analysis);
  const [interviewQuestions, setInterviewQuestions] =
    useState<JobMatchInterviewQuestions | null>(result.interviewQuestions ?? null);
  const [loadingInterview, setLoadingInterview] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState<RecruiterEmailTemplate | null>(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [email, setEmail] = useState<RecruiterEmail | null>(null);
  const [exporting, setExporting] = useState(false);
  const [interviewExpanded, setInterviewExpanded] = useState(Boolean(result.interviewQuestions));
  const [accordionResetKey, setAccordionResetKey] = useState(0);

  useEffect(() => {
    setInterviewQuestions(result.interviewQuestions ?? null);
    if (result.interviewQuestions) setInterviewExpanded(true);
  }, [result.id, result.interviewQuestions]);

  async function loadOrGenerateInterviewQuestions(regenerate = false) {
    setLoadingInterview(true);
    setInterviewExpanded(true);
    if (regenerate) {
      setAccordionResetKey((k) => k + 1);
    }
    try {
      let data = !regenerate ? interviewQuestions : null;
      if (!data && !regenerate) {
        data = await fetchInterviewQuestions(candidateId, result.id);
      }
      if (!data || regenerate) {
        data = await generateInterviewQuestions(candidateId, result.id, regenerate);
      }
      setInterviewQuestions(data);
      onInterviewQuestionsChange?.(data);
    } catch (err) {
      toast({
        title: "Failed to generate interview questions",
        description: err instanceof Error ? err.message : undefined,
        variant: "destructive",
      });
    } finally {
      setLoadingInterview(false);
    }
  }

  async function handleGenerateEmail(forceRegenerate = false) {
    if (!emailTemplate) return;

    setEmailLoading(true);
    try {
      const data = await generateRecruiterEmail(
        candidateId,
        result.id,
        emailTemplate,
        forceRegenerate
      );
      setEmail(data);
    } catch (err) {
      toast({
        title: "Failed to generate email",
        description: err instanceof Error ? err.message : undefined,
        variant: "destructive",
      });
    } finally {
      setEmailLoading(false);
    }
  }

  function handleExportReport() {
    setExporting(true);
    try {
      exportHiringReportPdf({
        candidateId,
        candidateName,
        candidateEmail,
        candidateRole,
        record: { ...result, interviewQuestions },
        interviewQuestions,
      });
      toast({ title: "Report exported", variant: "success" });
    } catch {
      toast({ title: "Failed to export report", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  function handleEmailOpenChange(open: boolean) {
    setEmailOpen(open);
    if (!open) {
      setEmailTemplate(null);
      setEmail(null);
      setEmailLoading(false);
    }
  }

  return (
    <div
      className="space-y-10 animate-in fade-in-0 slide-in-from-bottom-2 duration-300"
      aria-live="polite"
    >
      {/* Score hero — side-by-side on desktop, stacked on mobile */}
      <div className="overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-b from-muted/40 to-background shadow-soft">
        <div className="flex flex-col items-center gap-6 px-6 py-8 lg:flex-row lg:items-center lg:gap-10 lg:px-10 lg:py-8">
          <div className="shrink-0">
            <MatchScoreRing score={analysis.matchScore} size={148} strokeWidth={10} />
          </div>
          <div className="min-w-0 flex-1 space-y-4 text-center lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <Badge variant={recommendationVariant(analysis.recommendation)}>
                {RECOMMENDATION_LABELS[analysis.recommendation]}
              </Badge>
              <Badge variant={CONFIDENCE_VARIANTS[confidence]}>
                {CONFIDENCE_LABELS[confidence]}
              </Badge>
            </div>
            <p className="text-sm leading-relaxed text-foreground/90">
              {analysis.summary}
            </p>
          </div>
        </div>

        {analysis.scoreBreakdown && (
          <div className="border-t border-border/40 px-6 pb-6 pt-2 sm:px-8">
            <JobMatchScoreBreakdown breakdown={analysis.scoreBreakdown} className="border-0 bg-transparent shadow-none" />
          </div>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <JobMatchInfoCard title="Strengths">
          <BulletList items={analysis.strengths} emptyMessage="No strengths listed." />
        </JobMatchInfoCard>
        <JobMatchInfoCard title="Gaps">
          <BulletList items={analysis.gaps} emptyMessage="No gaps listed." />
        </JobMatchInfoCard>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <JobMatchInfoCard title="Matched skills">
          <SkillBadges skills={analysis.matchedSkills} />
        </JobMatchInfoCard>
        <JobMatchInfoCard title="Missing skills">
          <SkillBadges skills={analysis.missingSkills} />
        </JobMatchInfoCard>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <JobMatchInfoCard title="Experience assessment">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {analysis.experienceAssessment}
          </p>
        </JobMatchInfoCard>
        <JobMatchInfoCard title="Education assessment">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {analysis.educationAssessment}
          </p>
        </JobMatchInfoCard>
      </div>

      <JobMatchInfoCard title="Interview focus">
        <BulletList
          items={analysis.interviewFocus}
          emptyMessage="No interview focus areas suggested."
        />
      </JobMatchInfoCard>

      <JobMatchQuickActions
        onInterviewQuestions={() => loadOrGenerateInterviewQuestions(false)}
        onRecruiterEmail={() => setEmailOpen(true)}
        onExportReport={handleExportReport}
        onRunAgain={onRunAgain}
        loadingInterview={loadingInterview}
        loadingExport={exporting}
        analysing={analysing}
      />

      <JobMatchInterviewSection
        questions={interviewQuestions}
        loading={loadingInterview}
        open={interviewExpanded}
        onOpenChange={setInterviewExpanded}
        accordionResetKey={accordionResetKey}
        onGenerate={() => loadOrGenerateInterviewQuestions(false)}
        onRegenerate={() => loadOrGenerateInterviewQuestions(true)}
      />

      <JobMatchEmailDialog
        open={emailOpen}
        onOpenChange={handleEmailOpenChange}
        loading={emailLoading}
        email={email}
        template={emailTemplate}
        onTemplateChange={(template) => {
          setEmailTemplate(template);
          setEmail(null);
        }}
        onGenerate={() => handleGenerateEmail(Boolean(email))}
      />

      <p className="text-center text-xs text-muted-foreground">
        AI-generated assessment — review before making hiring decisions.
      </p>
    </div>
  );
}

function recommendationVariant(
  recommendation: JobMatchRecommendation
): "default" | "secondary" | "outline" | "destructive" {
  switch (recommendation) {
    case "strong_match":
      return "default";
    case "good_match":
      return "secondary";
    case "partial_match":
      return "outline";
    default:
      return "destructive";
  }
}

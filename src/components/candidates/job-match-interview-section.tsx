"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, MessageSquareQuote, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { InterviewQuestionsSkeleton } from "@/components/candidates/job-match-skeletons";
import type { JobMatchInterviewQuestions } from "@/lib/validations/job-match";

interface JobMatchInterviewSectionProps {
  questions: JobMatchInterviewQuestions | null;
  loading: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  accordionResetKey?: number;
  onGenerate: () => void;
  onRegenerate: () => void;
}

interface QuestionItemProps {
  id: string;
  index: number;
  question: string;
  strongAnswer: string;
  redFlags: string[];
  expanded: boolean;
  onToggle: (id: string) => void;
}

function QuestionItem({
  id,
  index,
  question,
  strongAnswer,
  redFlags,
  expanded,
  onToggle,
}: QuestionItemProps) {
  const panelId = `question-panel-${id}`;
  const triggerId = `question-trigger-${id}`;

  return (
    <div className="overflow-hidden rounded-xl border border-border/50 bg-card/80 shadow-soft transition-shadow hover:shadow-md">
      <button
        type="button"
        id={triggerId}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => onToggle(id)}
        className="flex w-full items-start gap-3 px-4 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
          {index + 1}
        </span>
        <span className="flex-1 text-sm font-medium leading-snug">{question}</span>
        {expanded ? (
          <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </button>

      {expanded && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          className="space-y-4 border-t border-border/40 px-4 pb-4 pt-3 animate-in fade-in-0 slide-in-from-top-1 duration-200"
        >
          <div className="rounded-lg bg-muted/30 px-3 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Strong answer should include
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">{strongAnswer}</p>
          </div>

          {redFlags.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden />
                Red flags
              </p>
              <ul className="space-y-1.5">
                {redFlags.map((flag) => (
                  <li key={flag} className="flex gap-2 text-sm text-muted-foreground">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-500/70" aria-hidden />
                    {flag}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionBlock({
  title,
  prefix,
  items,
  openQuestionId,
  onToggle,
}: {
  title: string;
  prefix: string;
  items: JobMatchInterviewQuestions["technical"];
  openQuestionId: string | null;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h5>
      <div className="space-y-3">
        {items.map((item, index) => {
          const id = `${prefix}-${index}`;
          return (
            <QuestionItem
              key={id}
              id={id}
              index={index}
              question={item.question}
              strongAnswer={item.strongAnswer}
              redFlags={item.redFlags}
              expanded={openQuestionId === id}
              onToggle={onToggle}
            />
          );
        })}
      </div>
    </div>
  );
}

export function JobMatchInterviewSection({
  questions,
  loading,
  open: controlledOpen,
  onOpenChange,
  accordionResetKey = 0,
  onGenerate,
  onRegenerate,
}: JobMatchInterviewSectionProps) {
  const [internalOpen, setInternalOpen] = useState(Boolean(questions));
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  useEffect(() => {
    setOpenQuestionId(null);
  }, [accordionResetKey]);

  function handleQuestionToggle(id: string) {
    setOpenQuestionId((current) => (current === id ? null : id));
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/50 bg-card/60 shadow-soft">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-5 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="text-sm font-semibold tracking-tight">Interview questions</span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
        )}
      </button>

      {open && (
        <div className="space-y-5 border-t border-border/40 px-5 py-5 animate-in fade-in-0 slide-in-from-top-1 duration-200">
          {!questions && !loading && (
            <EmptyState
              icon={MessageSquareQuote}
              title="No interview questions yet"
              description="Generate tailored technical and behavioural questions based on this assessment."
              compact
              action={{ label: "Generate interview questions", onClick: onGenerate }}
            />
          )}

          {loading && <InterviewQuestionsSkeleton />}

          {questions && !loading && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={onRegenerate}
                  aria-label="Regenerate interview questions"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  Regenerate
                </Button>
              </div>
              <QuestionBlock
                title="Technical (5)"
                prefix="technical"
                items={questions.technical}
                openQuestionId={openQuestionId}
                onToggle={handleQuestionToggle}
              />
              <QuestionBlock
                title="Behavioural (3)"
                prefix="behavioural"
                items={questions.behavioural}
                openQuestionId={openQuestionId}
                onToggle={handleQuestionToggle}
              />
              {questions.followUp.length > 0 && (
                <div className="space-y-3">
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Follow-up prompts
                  </h5>
                  <ul className="space-y-2">
                    {questions.followUp.map((item) => (
                      <li
                        key={item}
                        className="flex gap-2.5 rounded-lg border border-border/40 bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" aria-hidden />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

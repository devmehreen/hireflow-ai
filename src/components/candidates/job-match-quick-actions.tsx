"use client";

import type { ReactNode } from "react";
import {
  FileDown,
  Loader2,
  Mail,
  MessageSquareQuote,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface JobMatchQuickActionsProps {
  onInterviewQuestions: () => void;
  onRecruiterEmail: () => void;
  onExportReport: () => void;
  onRunAgain: () => void;
  loadingInterview?: boolean;
  loadingExport?: boolean;
  analysing?: boolean;
}

const actionButtonClass =
  "h-9 min-h-9 transition-shadow hover:shadow-sm [&_svg]:shrink-0";

function ActionIcon({ loading, children }: { loading?: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex w-4 shrink-0 items-center justify-center">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : children}
    </span>
  );
}

export function JobMatchQuickActions({
  onInterviewQuestions,
  onRecruiterEmail,
  onExportReport,
  onRunAgain,
  loadingInterview,
  loadingExport,
  analysing,
}: JobMatchQuickActionsProps) {
  return (
    <div
      className="flex flex-wrap gap-2 border-t border-border/40 pt-6"
      role="group"
      aria-label="AI quick actions"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={actionButtonClass}
        onClick={onInterviewQuestions}
        disabled={loadingInterview}
        aria-busy={loadingInterview}
      >
        <ActionIcon loading={loadingInterview}>
          <MessageSquareQuote className="h-4 w-4" aria-hidden />
        </ActionIcon>
        Generate interview questions
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={actionButtonClass}
        onClick={onRecruiterEmail}
      >
        <Mail className="h-4 w-4" aria-hidden />
        Generate recruiter email
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(actionButtonClass)}
        onClick={onExportReport}
        disabled={loadingExport}
        aria-busy={loadingExport}
      >
        <ActionIcon loading={loadingExport}>
          <FileDown className="h-4 w-4" aria-hidden />
        </ActionIcon>
        Export hiring report
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={actionButtonClass}
        onClick={onRunAgain}
        disabled={analysing}
        aria-busy={analysing}
      >
        <ActionIcon loading={analysing}>
          <RefreshCw className="h-4 w-4" aria-hidden />
        </ActionIcon>
        Run again
      </Button>
    </div>
  );
}

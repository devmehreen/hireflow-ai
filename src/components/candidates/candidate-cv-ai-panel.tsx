"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { analyseCvFile } from "@/features/candidates/client";
import {
  getConflictingFields,
  getFieldLabel,
  mapCvAnalysisToFormFields,
  mergeCvAnalysisIntoForm,
  type CvFillMode,
} from "@/features/candidates/cv-analysis-mapper";
import type { CvAnalysisResult } from "@/lib/validations/cv-analysis";
import type { CandidateCreateInput } from "@/lib/validations";
import { cn } from "@/lib/utils";

interface CandidateCvAiPanelProps {
  cvFile: File | null;
  disabled?: boolean;
  getFormValues: () => CandidateCreateInput;
  onApply: (
    values: Partial<CandidateCreateInput>,
    meta: { filledCount: number; filledFields: string[] }
  ) => void;
}

export function CandidateCvAiPanel({
  cvFile,
  disabled,
  getFormValues,
  onApply,
}: CandidateCvAiPanelProps) {
  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState(false);
  const [pendingAnalysis, setPendingAnalysis] = useState<CvAnalysisResult | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [showOverwriteDialog, setShowOverwriteDialog] = useState(false);

  async function handleAnalyse() {
    if (!cvFile || analysing) return;
    setAnalysing(true);
    setError(null);
    setSuccessMessage(null);
    setAiNotice(false);

    try {
      const result = await analyseCvFile(cvFile);
      const extracted = mapCvAnalysisToFormFields(result);
      const current = getFormValues();
      const conflicting = getConflictingFields(current, extracted);

      if (conflicting.length > 0) {
        setPendingAnalysis(result);
        setConflicts(conflicting);
        setShowOverwriteDialog(true);
        return;
      }

      applyAnalysis(result, "empty-only");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "AI analysis failed. Please try again."
      );
    } finally {
      setAnalysing(false);
    }
  }

  function applyAnalysis(data: CvAnalysisResult, mode: CvFillMode) {
    const extracted = mapCvAnalysisToFormFields(data);
    const current = getFormValues();
    const { values, filledFields } = mergeCvAnalysisIntoForm(current, extracted, mode);

    onApply(values, {
      filledCount: filledFields.length,
      filledFields,
    });

    setAiNotice(true);
    setSuccessMessage(
      filledFields.length > 0
        ? `CV analysed. ${filledFields.length} field${filledFields.length !== 1 ? "s were" : " was"} filled automatically.`
        : "CV analysed. No empty fields were available to fill."
    );
    setPendingAnalysis(null);
    setShowOverwriteDialog(false);
  }

  function handleFillEmptyOnly() {
    if (!pendingAnalysis) return;
    setAnalysing(false);
    applyAnalysis(pendingAnalysis, "empty-only");
  }

  function handleReplaceAll() {
    if (!pendingAnalysis) return;
    setAnalysing(false);
    applyAnalysis(pendingAnalysis, "replace");
  }

  if (!cvFile) return null;

  return (
    <>
      <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="h-4 w-4 text-primary" />
              AI CV analysis
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Extract details from {cvFile.name} with Gemini and fill the form
              for review.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={disabled || analysing}
            onClick={handleAnalyse}
            className="shrink-0"
          >
            {analysing ? (
              <>
                <Loader2 className="animate-spin" />
                Analysing CV…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyse CV with AI
              </>
            )}
          </Button>
        </div>

        {aiNotice && (
          <p className="text-xs text-muted-foreground">
            AI-generated — review every field before saving. You remain responsible for
            the accuracy of this profile.
          </p>
        )}

        {successMessage && (
          <p
            role="status"
            className="rounded-lg border border-emerald/30 bg-emerald/10 px-3 py-2 text-sm text-emerald"
          >
            {successMessage}
          </p>
        )}

        {error && (
          <div role="alert" className="space-y-2">
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={analysing || disabled}
              onClick={handleAnalyse}
            >
              Retry analysis
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={showOverwriteDialog} onOpenChange={setShowOverwriteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Some fields already have values</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  AI analysis found data for fields you have already started editing:
                </p>
                <ul className="list-inside list-disc">
                  {conflicts.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
                <p>Choose how you would like to apply the extracted data.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button type="button" variant="outline" onClick={handleFillEmptyOnly}>
              Fill empty fields only
            </Button>
            <Button type="button" onClick={handleReplaceAll}>
              Replace matching fields
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function AiFilledFieldHint({
  field,
  filledFields,
}: {
  field: string;
  filledFields: string[];
}) {
  if (!filledFields.includes(field)) return null;
  return (
    <p className={cn("text-[11px] text-primary")}>
      Filled by AI — {getFieldLabel(field)}
    </p>
  );
}

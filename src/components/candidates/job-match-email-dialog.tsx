"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RecruiterEmailSkeleton } from "@/components/candidates/job-match-skeletons";
import { RecruiterEmailPreview } from "@/components/candidates/recruiter-email-preview";
import { EmptyState } from "@/components/shared/empty-state";
import type { RecruiterEmail, RecruiterEmailTemplate } from "@/lib/validations/job-match";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

const TEMPLATE_LABELS: Record<RecruiterEmailTemplate, string> = {
  invite: "Invite to interview",
  more_info: "Request more information",
  rejection: "Polite rejection",
};

interface JobMatchEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  email: RecruiterEmail | null;
  template: RecruiterEmailTemplate | null;
  onTemplateChange: (template: RecruiterEmailTemplate) => void;
  onGenerate: () => void;
}

export function JobMatchEmailDialog({
  open,
  onOpenChange,
  loading,
  email,
  template,
  onTemplateChange,
  onGenerate,
}: JobMatchEmailDialogProps) {
  const [copied, setCopied] = useState(false);
  const hasTemplate = template != null;

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  async function handleCopy() {
    if (!email) return;
    const text = `Subject: ${email.subject}\n\n${email.body}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast({ title: "Email copied to clipboard", variant: "success" });
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:rounded-2xl">
        <DialogHeader className="space-y-2 border-b border-border/50 px-6 py-5">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Mail className="h-5 w-5 text-primary" aria-hidden />
            Recruiter email
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Generate a professional candidate email from this assessment. Nothing is sent
            automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="space-y-2">
            <Label htmlFor="email-template">Template</Label>
            <Select
              value={template ?? undefined}
              onValueChange={(v) => onTemplateChange(v as RecruiterEmailTemplate)}
            >
              <SelectTrigger id="email-template" aria-label="Email template">
                <SelectValue placeholder="Select an email template..." />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TEMPLATE_LABELS) as RecruiterEmailTemplate[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {TEMPLATE_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            className="h-9 min-w-[9rem]"
            onClick={onGenerate}
            disabled={loading || !hasTemplate}
            aria-busy={loading}
            aria-disabled={loading || !hasTemplate}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" aria-hidden />
                Generating…
              </>
            ) : (
              "Generate email"
            )}
          </Button>

          {loading && <RecruiterEmailSkeleton />}

          {email && !loading && (
            <div className="space-y-5 animate-in fade-in-0 duration-300">
              <div className="space-y-2">
                <Label htmlFor="email-subject">Subject</Label>
                <p
                  id="email-subject"
                  className="rounded-xl border border-border/50 bg-muted/30 px-4 py-3 text-sm font-medium leading-snug"
                >
                  {email.subject}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-body">Body</Label>
                <RecruiterEmailPreview id="email-body" body={email.body} />
              </div>
            </div>
          )}

          {!email && !loading && (
            <EmptyState
              icon={Mail}
              title="No email generated yet"
              description="Select a template and generate an email to preview it here."
              compact
            />
          )}
        </div>

        <DialogFooter className="sticky bottom-0 gap-2 border-t border-border/50 bg-card/95 px-6 py-4 backdrop-blur-sm sm:justify-between">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {email && (
            <Button
              type="button"
              onClick={handleCopy}
              disabled={copied}
              className={cn(
                "min-w-[140px] transition-all",
                copied && "border-emerald/30 bg-emerald/10 text-emerald hover:bg-emerald/10"
              )}
              aria-live="polite"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden />
                  Copy email
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

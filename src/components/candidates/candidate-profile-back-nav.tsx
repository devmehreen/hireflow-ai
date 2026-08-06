"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getCandidateProfileBackNav,
  type AssistantReturnContext,
} from "@/features/assistant/assistant-navigation";

interface CandidateProfileBackNavProps {
  returnContext: AssistantReturnContext | null;
}

export function CandidateProfileBackNav({
  returnContext,
}: CandidateProfileBackNavProps) {
  const backNav = getCandidateProfileBackNav(returnContext);

  if (backNav.showTextLabel) {
    return (
      <div className="flex shrink-0 flex-col gap-1 self-start">
        <Button variant="ghost" size="sm" asChild className="-ml-2 h-auto px-2 py-1.5">
          <Link href={backNav.href} aria-label={backNav.ariaLabel}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            <span>{backNav.label}</span>
          </Link>
        </Button>
        {backNav.contextLabel && (
          <p className="pl-2 text-xs text-muted-foreground">{backNav.contextLabel}</p>
        )}
      </div>
    );
  }

  return (
    <Button variant="ghost" size="icon" asChild className="mt-1 shrink-0 -ml-2">
      <Link href={backNav.href} aria-label={backNav.ariaLabel}>
        <ArrowLeft className="h-4 w-4" />
      </Link>
    </Button>
  );
}

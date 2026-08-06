"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreBadge } from "@/components/shared/score-badge";
import { SampleDataBadge } from "@/components/dashboard/sample-data-badge";
import { cn } from "@/lib/utils";

export interface AIRecommendation {
  id: string;
  candidateName: string;
  role: string;
  score: number;
  reason: string;
}

interface AIRecommendationsProps {
  recommendations: AIRecommendation[];
  isSample?: boolean;
  className?: string;
}

export function AIRecommendations({
  recommendations,
  isSample = false,
  className,
}: AIRecommendationsProps) {
  return (
    <Card className={cn("surface-card", className)}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald" />
              <CardTitle>AI Recommendations</CardTitle>
            </div>
            <CardDescription>
              Top-ranked candidates based on role fit and qualifications
            </CardDescription>
          </div>
          {isSample && <SampleDataBadge />}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((rec) => {
          const content = (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{rec.candidateName}</p>
                  <p className="text-xs text-muted-foreground">{rec.role}</p>
                </div>
                <ScoreBadge score={rec.score} showLabel={false} className="shrink-0" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {rec.reason}
              </p>
            </>
          );

          if (isSample) {
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-border/60 bg-muted/20 p-4 transition-colors hover:bg-muted/40"
              >
                {content}
              </div>
            );
          }

          return (
            <Link
              key={rec.id}
              href={`/candidates/${rec.id}`}
              className="block rounded-xl border border-border/60 bg-muted/20 p-4 transition-colors hover:bg-muted/40"
            >
              {content}
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}

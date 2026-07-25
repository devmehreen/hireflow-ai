"use client";

import { Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AIRecommendation {
  id: string;
  candidateName: string;
  role: string;
  score: number;
  reason: string;
}

interface AIRecommendationsProps {
  recommendations?: AIRecommendation[];
  className?: string;
}

const DEFAULT_RECOMMENDATIONS: AIRecommendation[] = [
  {
    id: "1",
    candidateName: "Sarah Mitchell",
    role: "Senior Nurse Practitioner",
    score: 94,
    reason: "Strong clinical credentials and 8 years ICU experience",
  },
  {
    id: "2",
    candidateName: "James Okonkwo",
    role: "Financial Analyst",
    score: 88,
    reason: "CFA qualified with relevant sector experience",
  },
  {
    id: "3",
    candidateName: "Emma Rodriguez",
    role: "Operations Manager",
    score: 91,
    reason: "Leadership track record across multi-site retail",
  },
];

export function AIRecommendations({
  recommendations = DEFAULT_RECOMMENDATIONS,
  className,
}: AIRecommendationsProps) {
  return (
    <Card className={cn("surface-card", className)}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald" />
          <CardTitle>AI Recommendations</CardTitle>
        </div>
        <CardDescription>
          Top-ranked candidates based on role fit and qualifications
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="rounded-xl border border-border/60 bg-muted/20 p-4 transition-colors hover:bg-muted/40"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{rec.candidateName}</p>
                <p className="text-xs text-muted-foreground">{rec.role}</p>
              </div>
              <Badge variant="success" className="shrink-0">
                {rec.score}% match
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {rec.reason}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

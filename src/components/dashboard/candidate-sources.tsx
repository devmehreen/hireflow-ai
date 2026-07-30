"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SourceItem {
  name: string;
  value: number;
  color: string;
}

interface CandidateSourcesProps {
  data?: SourceItem[];
  className?: string;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-soft">
      <p className="font-medium">{item.name}</p>
      <p className="text-muted-foreground">{item.value}% of candidates</p>
    </div>
  );
}

export function CandidateSources({ data, className }: CandidateSourcesProps) {
  const hasData = Boolean(data?.length);

  return (
    <Card className={cn("surface-card", className)}>
      <CardHeader>
        <CardTitle>Candidate Sources</CardTitle>
        <CardDescription>Where your applicants are coming from</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-center">
            <Users className="h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              No source data yet. Add candidates with a source to see this chart.
            </p>
          </div>
        ) : (
          <>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {data!.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {data!.map((source) => (
                <div key={source.name} className="flex items-center gap-2 text-xs">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: source.color }}
                  />
                  <span className="text-muted-foreground">{source.name}</span>
                  <span className="ml-auto font-medium">{source.value}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

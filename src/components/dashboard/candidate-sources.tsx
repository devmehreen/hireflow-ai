"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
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

const DEFAULT_SOURCES: SourceItem[] = [
  { name: "LinkedIn", value: 38, color: "hsl(var(--primary))" },
  { name: "Referrals", value: 24, color: "hsl(var(--emerald))" },
  { name: "Job Boards", value: 20, color: "hsl(var(--amber))" },
  { name: "Direct", value: 12, color: "hsl(var(--muted-foreground))" },
  { name: "Agencies", value: 6, color: "hsl(222 17% 40%)" },
];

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

export function CandidateSources({
  data = DEFAULT_SOURCES,
  className,
}: CandidateSourcesProps) {
  return (
    <Card className={cn("surface-card", className)}>
      <CardHeader>
        <CardTitle>Candidate Sources</CardTitle>
        <CardDescription>Where your applicants are coming from</CardDescription>
      </CardHeader>
      <CardContent>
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
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {data.map((source) => (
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
      </CardContent>
    </Card>
  );
}

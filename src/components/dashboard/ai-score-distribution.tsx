"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface ScoreBucket {
  range: string;
  count: number;
  min: number;
}

interface AIScoreDistributionProps {
  data?: ScoreBucket[];
  title?: string;
  description?: string;
}

const DEFAULT_DATA: ScoreBucket[] = [
  { range: "0-19", count: 8, min: 0 },
  { range: "20-39", count: 15, min: 20 },
  { range: "40-59", count: 32, min: 40 },
  { range: "60-79", count: 54, min: 60 },
  { range: "80-100", count: 41, min: 80 },
];

function getBarColor(min: number): string {
  if (min >= 80) return "hsl(var(--success))";
  if (min >= 60) return "hsl(var(--warning))";
  return "hsl(var(--destructive))";
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ScoreBucket }>;
}) {
  if (!active || !payload?.length) return null;

  const item = payload[0].payload;
  return (
    <div className="glass-card rounded-lg border px-3 py-2 text-sm shadow-md">
      <p className="font-medium">Score {item.range}</p>
      <p className="text-muted-foreground">{item.count} candidates</p>
    </div>
  );
}

export function AIScoreDistribution({
  data = DEFAULT_DATA,
  title = "AI Score Distribution",
  description = "Candidate screening scores across all active applications",
}: AIScoreDistributionProps) {
  return (
    <Card className="glass-card border-white/20 dark:border-gray-700/30">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex flex-wrap gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-success" />
            <span className="text-muted-foreground">Strong (80+)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-warning" />
            <span className="text-muted-foreground">Moderate (60–79)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-destructive" />
            <span className="text-muted-foreground">Low (&lt;60)</span>
          </div>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
                vertical={false}
              />
              <XAxis
                dataKey="range"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {data.map((entry) => (
                  <Cell key={entry.range} fill={getBarColor(entry.min)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

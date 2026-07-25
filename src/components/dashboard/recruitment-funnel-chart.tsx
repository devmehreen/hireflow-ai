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
import { pipelineStageLabel } from "@/lib/utils";

export interface FunnelStage {
  stage: string;
  count: number;
}

interface RecruitmentFunnelChartProps {
  data?: FunnelStage[];
  title?: string;
  description?: string;
}

const DEFAULT_DATA: FunnelStage[] = [
  { stage: "APPLIED", count: 248 },
  { stage: "SCREENING", count: 186 },
  { stage: "INTERVIEW", count: 92 },
  { stage: "OFFER", count: 24 },
  { stage: "HIRED", count: 18 },
];

const STAGE_COLORS = [
  "hsl(var(--primary))",
  "hsl(221.2 83.2% 63.3%)",
  "hsl(221.2 83.2% 73.3%)",
  "hsl(var(--success))",
  "hsl(142.1 76.2% 46.3%)",
];

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: FunnelStage }>;
}) {
  if (!active || !payload?.length) return null;

  const item = payload[0].payload;
  return (
    <div className="glass-card rounded-lg border px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{pipelineStageLabel(item.stage)}</p>
      <p className="text-muted-foreground">{item.count} candidates</p>
    </div>
  );
}

export function RecruitmentFunnelChart({
  data = DEFAULT_DATA,
  title = "Recruitment Funnel",
  description = "Candidate progression through pipeline stages",
}: RecruitmentFunnelChartProps) {
  const chartData = data.map((item) => ({
    ...item,
    label: pipelineStageLabel(item.stage),
  }));

  return (
    <Card className="glass-card border-white/20 dark:border-gray-700/30">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="hsl(var(--border))"
              />
              <XAxis
                type="number"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={100}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={28}>
                {chartData.map((_, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={STAGE_COLORS[index % STAGE_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

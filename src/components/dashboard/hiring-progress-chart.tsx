"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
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

export interface HiringProgressPoint {
  month: string;
  hires: number;
  target: number;
}

interface HiringProgressChartProps {
  data?: HiringProgressPoint[];
  title?: string;
  description?: string;
}

const DEFAULT_DATA: HiringProgressPoint[] = [
  { month: "Jan", hires: 4, target: 6 },
  { month: "Feb", hires: 7, target: 6 },
  { month: "Mar", hires: 5, target: 8 },
  { month: "Apr", hires: 9, target: 8 },
  { month: "May", hires: 11, target: 10 },
  { month: "Jun", hires: 8, target: 10 },
  { month: "Jul", hires: 12, target: 12 },
];

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="glass-card rounded-lg border px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} style={{ color: entry.color }}>
          {entry.dataKey === "hires" ? "Hires" : "Target"}: {entry.value}
        </p>
      ))}
    </div>
  );
}

export function HiringProgressChart({
  data = DEFAULT_DATA,
  title = "Hiring Progress",
  description = "Monthly hires vs recruitment targets",
}: HiringProgressChartProps) {
  return (
    <Card className="glass-card border-white/20 dark:border-gray-700/30">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="hiresGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="target"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={2}
                strokeDasharray="4 4"
                fill="transparent"
              />
              <Area
                type="monotone"
                dataKey="hires"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#hiresGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

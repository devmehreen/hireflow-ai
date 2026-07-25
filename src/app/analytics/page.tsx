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
import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RecruitmentFunnelChart } from "@/components/dashboard/recruitment-funnel-chart";
import { AIScoreDistribution } from "@/components/dashboard/ai-score-distribution";
import { StatCard } from "@/components/dashboard/stat-card";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch, buildQuery } from "@/lib/api/client";
import type { FunnelStage } from "@/components/dashboard/recruitment-funnel-chart";
import type { ScoreBucket } from "@/components/dashboard/ai-score-distribution";

interface DashboardStats {
  stageBreakdown: Record<string, number>;
  timeToHire: {
    averageDays: number;
    medianDays: number;
    sampleSize: number;
    byJob: Array<{ jobId: string; title: string; averageDays: number; count: number }>;
  };
}

interface FunnelResponse {
  total: number;
  rejected: number;
  conversionRate: number;
  funnel: Array<{ stage: string; count: number; percentage: number }>;
}

interface CandidateRow {
  source: string | null;
}

interface ApplicationRow {
  aiScore: number | null;
}

function buildScoreBuckets(applications: ApplicationRow[]): ScoreBucket[] {
  const buckets = [
    { range: "0-19", count: 0, min: 0 },
    { range: "20-39", count: 0, min: 20 },
    { range: "40-59", count: 0, min: 40 },
    { range: "60-79", count: 0, min: 60 },
    { range: "80-100", count: 0, min: 80 },
  ];

  for (const app of applications) {
    if (app.aiScore == null) continue;
    const score = app.aiScore;
    if (score < 20) buckets[0].count++;
    else if (score < 40) buckets[1].count++;
    else if (score < 60) buckets[2].count++;
    else if (score < 80) buckets[3].count++;
    else buckets[4].count++;
  }
  return buckets;
}

function buildSourcePerformance(candidates: CandidateRow[]) {
  const map = new Map<string, number>();
  for (const c of candidates) {
    const source = c.source ?? "Direct";
    map.set(source, (map.get(source) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

const SOURCE_COLORS = [
  "hsl(var(--primary))",
  "hsl(221.2 83.2% 63.3%)",
  "hsl(var(--success))",
  "hsl(var(--warning))",
  "hsl(262 83% 58%)",
  "hsl(330 81% 60%)",
  "hsl(174 72% 40%)",
  "hsl(24 95% 53%)",
];

export default function AnalyticsPage() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["analytics-dashboard"],
    queryFn: () => apiFetch<DashboardStats>("/api/analytics/dashboard"),
  });

  const { data: funnelData, isLoading: funnelLoading } = useQuery({
    queryKey: ["analytics-funnel"],
    queryFn: () => apiFetch<FunnelResponse>("/api/analytics/funnel"),
  });

  const { data: appsData } = useQuery({
    queryKey: ["analytics-applications"],
    queryFn: () =>
      apiFetch<{ applications: ApplicationRow[] }>(
        "/api/applications?limit=100"
      ),
  });

  const { data: candidatesData } = useQuery({
    queryKey: ["analytics-candidates"],
    queryFn: () =>
      apiFetch<{ candidates: CandidateRow[] }>(
        "/api/candidates?limit=100"
      ),
  });

  if (statsLoading || funnelLoading) {
    return (
      <DashboardShell title="Analytics">
        <LoadingSkeleton />
      </DashboardShell>
    );
  }

  const funnelChartData: FunnelStage[] =
    funnelData?.funnel.map((f) => ({ stage: f.stage, count: f.count })) ?? [];

  const scoreData = buildScoreBuckets(appsData?.applications ?? []);
  const sourceData = buildSourcePerformance(candidatesData?.candidates ?? []);
  const timeToHireByJob = stats?.timeToHire.byJob ?? [];

  return (
    <DashboardShell title="Analytics">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-1 text-muted-foreground">
            Deep insights into your recruitment performance
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Conversion Rate"
            value={`${funnelData?.conversionRate ?? 0}%`}
            icon={BarChart3}
            index={0}
          />
          <StatCard
            title="Avg. Time to Hire"
            value={`${stats?.timeToHire.averageDays ?? 0} days`}
            icon={BarChart3}
            index={1}
          />
          <StatCard
            title="Median Time to Hire"
            value={`${stats?.timeToHire.medianDays ?? 0} days`}
            icon={BarChart3}
            index={2}
          />
          <StatCard
            title="Total in Funnel"
            value={funnelData?.total ?? 0}
            icon={BarChart3}
            index={3}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <RecruitmentFunnelChart
            data={funnelChartData}
            title="Recruitment Funnel"
            description={`${funnelData?.rejected ?? 0} rejected · ${funnelData?.conversionRate ?? 0}% hire rate`}
          />
          <AIScoreDistribution data={scoreData} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Time to Hire by Role</CardTitle>
              <CardDescription>
                Average days from application to hire ({stats?.timeToHire.sampleSize ?? 0} hires)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {timeToHireByJob.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No hire data available yet
                </p>
              ) : (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={timeToHireByJob}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                      <YAxis
                        type="category"
                        dataKey="title"
                        width={120}
                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload as { title: string; averageDays: number; count: number };
                          return (
                            <div className="glass-card rounded-lg border px-3 py-2 text-sm shadow-md">
                              <p className="font-medium">{item.title}</p>
                              <p className="text-muted-foreground">{item.averageDays} days avg · {item.count} hires</p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="averageDays" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Source Performance</CardTitle>
              <CardDescription>Applications by candidate source</CardDescription>
            </CardHeader>
            <CardContent>
              {sourceData.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No source data available
                </p>
              ) : (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sourceData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="source"
                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload as { source: string; count: number };
                          return (
                            <div className="glass-card rounded-lg border px-3 py-2 text-sm shadow-md">
                              <p className="font-medium">{item.source}</p>
                              <p className="text-muted-foreground">{item.count} applications</p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                        {sourceData.map((_, i) => (
                          <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}

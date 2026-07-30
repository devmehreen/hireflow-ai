"use client";

import Link from "next/link";
import {
  Briefcase,
  Calendar,
  Clock,
  FileCheck,
  Users,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecruitmentFunnelChart } from "@/components/dashboard/recruitment-funnel-chart";
import { HiringProgressChart } from "@/components/dashboard/hiring-progress-chart";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { AIScoreDistribution } from "@/components/dashboard/ai-score-distribution";
import { AIRecommendations } from "@/components/dashboard/ai-recommendations";
import { CandidateSources } from "@/components/dashboard/candidate-sources";
import { StageBadge } from "@/components/candidates/stage-badge";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { apiFetch } from "@/lib/api/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { candidateFullName, type CandidateStats } from "@/features/candidates/types";
import type { ActivityItem } from "@/components/dashboard/recent-activity";
import type { FunnelStage } from "@/components/dashboard/recruitment-funnel-chart";
import type { ScoreBucket } from "@/components/dashboard/ai-score-distribution";
import { formatRelativeTime } from "@/lib/utils";

interface DashboardStats {
  openJobs: number;
  totalCandidates: number;
  activeApplications: number;
  hiredThisMonth: number;
  upcomingInterviews: number;
  averageAiScore: number;
  recentApplications: number;
  stageBreakdown: Record<string, number>;
  timeToHire: {
    averageDays: number;
    medianDays: number;
    sampleSize: number;
  };
}

interface ApplicationRow {
  id: string;
  aiScore: number | null;
  stage: string;
  candidate: { firstName: string; lastName: string };
  job: { title: string };
  appliedAt: string;
}

function buildCandidateFunnelData(
  byStage: CandidateStats["byStage"] | undefined
): FunnelStage[] {
  const stages = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED"] as const;
  return stages.map((stage) => ({
    stage,
    count: byStage?.[stage] ?? 0,
  }));
}

const SOURCE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--emerald))",
  "hsl(var(--amber))",
  "hsl(var(--muted-foreground))",
  "hsl(222 17% 40%)",
  "hsl(var(--destructive))",
];

function buildSourceChartData(stats: CandidateStats | undefined) {
  if (!stats?.bySource.length) return undefined;
  const total = stats.bySource.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return undefined;

  return stats.bySource.map((item, index) => ({
    name: item.source,
    value: Math.round((item.count / total) * 100),
    color: SOURCE_COLORS[index % SOURCE_COLORS.length],
  }));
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

function buildActivities(
  stats: DashboardStats | undefined,
  candidateStats: CandidateStats | undefined,
  apps: ApplicationRow[]
): ActivityItem[] {
  const items: ActivityItem[] = [];

  if (candidateStats && candidateStats.recentlyAdded > 0) {
    items.push({
      id: "recent-candidates",
      type: "application",
      title: `${candidateStats.recentlyAdded} candidates added`,
      description: "New profiles in the last 30 days",
      timestamp: new Date(),
      actor: "Recruitment",
    });
  }

  if (stats && stats.recentApplications > 0) {
    items.push({
      id: "recent-apps",
      type: "application",
      title: `${stats.recentApplications} new applications`,
      description: "Received in the last 30 days",
      timestamp: new Date(),
      actor: "System",
    });
  }

  if (stats && stats.upcomingInterviews > 0) {
    items.push({
      id: "upcoming-interviews",
      type: "interview",
      title: `${stats.upcomingInterviews} interviews scheduled`,
      description: "Upcoming across your pipeline",
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      actor: "Calendar",
    });
  }

  for (const app of apps.slice(0, 3)) {
    if (app.aiScore != null) {
      items.push({
        id: `score-${app.id}`,
        type: "ai_score",
        title: "AI screening completed",
        description: `${app.candidate.firstName} ${app.candidate.lastName} scored ${Math.round(app.aiScore)}/100 for ${app.job.title}`,
        timestamp: app.appliedAt,
        actor: "HireFlow AI",
      });
    }
  }

  if (candidateStats && candidateStats.hiredCount > 0) {
    items.push({
      id: "hired-candidates",
      type: "hire",
      title: `${candidateStats.hiredCount} hired candidates`,
      description: "Candidates marked as hired in your pipeline",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      actor: "HR Team",
    });
  } else if (stats && stats.hiredThisMonth > 0) {
    items.push({
      id: "hired",
      type: "hire",
      title: `${stats.hiredThisMonth} hires this month`,
      description: "Recent placements across your organisation",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      actor: "HR Team",
    });
  }

  return items.slice(0, 6);
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => apiFetch<DashboardStats>("/api/analytics/dashboard"),
  });

  const { data: candidateStats } = useQuery({
    queryKey: ["candidate-stats"],
    queryFn: () => apiFetch<CandidateStats>("/api/candidates/stats"),
  });

  const { data: appsData } = useQuery({
    queryKey: ["dashboard-applications"],
    queryFn: () =>
      apiFetch<{ applications: ApplicationRow[] }>(
        "/api/applications?limit=50&status=ACTIVE"
      ),
  });

  if (statsLoading) {
    return (
      <DashboardShell title="Overview">
        <LoadingSkeleton />
      </DashboardShell>
    );
  }

  const applications = appsData?.applications ?? [];
  const funnelData = buildCandidateFunnelData(candidateStats?.byStage);
  const sourceData = buildSourceChartData(candidateStats);
  const scoreData = buildScoreBuckets(applications);
  const activities = buildActivities(stats, candidateStats, applications);
  const offersPending = candidateStats?.byStage?.OFFER ?? stats?.stageBreakdown?.OFFER ?? 0;

  return (
    <DashboardShell title="Overview">
      <div className="space-y-8">
        <div>
          <h1 className="page-heading">Overview</h1>
          <p className="page-subheading">
            Your recruitment pipeline at a glance — open roles, active candidates,
            and team activity.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title="Open Jobs"
            value={stats?.openJobs ?? 0}
            icon={Briefcase}
            index={0}
          />
          <StatCard
            title="Active Candidates"
            value={candidateStats?.total ?? stats?.totalCandidates ?? 0}
            icon={Users}
            index={1}
          />
          <StatCard
            title="Interviews Today"
            value={stats?.upcomingInterviews ?? 0}
            icon={Calendar}
            index={2}
          />
          <StatCard
            title="Offers Pending"
            value={offersPending}
            icon={FileCheck}
            iconClassName="bg-amber/10"
            index={3}
          />
          <StatCard
            title="Time to Hire"
            value={`${stats?.timeToHire.averageDays ?? 0} days`}
            icon={Clock}
            iconClassName="bg-emerald/10"
            index={4}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RecruitmentFunnelChart
              data={funnelData}
              title="Candidate Pipeline"
              description="Candidates by hiring stage in your organisation"
            />
          </div>
          <CandidateSources data={sourceData} />
        </div>

        {candidateStats && candidateStats.recentCandidates.length > 0 && (
          <Card className="surface-card">
            <CardHeader>
              <CardTitle>Recent candidates</CardTitle>
              <CardDescription>
                Latest profiles added to your talent pool
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border/60">
              {candidateStats.recentCandidates.map((candidate) => (
                <Link
                  key={candidate.id}
                  href={`/candidates/${candidate.id}`}
                  className="flex flex-col gap-2 py-3 transition-colors first:pt-0 last:pb-0 hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">{candidateFullName(candidate)}</p>
                    <p className="text-sm text-muted-foreground">
                      {candidate.appliedRole ?? "No applied role"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StageBadge stage={candidate.currentStage} />
                    <time className="text-xs text-muted-foreground">
                      {formatRelativeTime(candidate.createdAt)}
                    </time>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <RecentActivity
            activities={activities}
            title="Team Activity"
            description="Latest actions from your recruitment team"
            className="lg:col-span-2"
          />
          <AIRecommendations />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <HiringProgressChart />
          <AIScoreDistribution data={scoreData} />
        </div>
      </div>
    </DashboardShell>
  );
}

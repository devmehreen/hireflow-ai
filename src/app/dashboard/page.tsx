"use client";

import {
  Briefcase,
  Calendar,
  Clock,
  FileCheck,
  Sparkles,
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
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { apiFetch } from "@/lib/api/client";
import type { ActivityItem } from "@/components/dashboard/recent-activity";
import type { FunnelStage } from "@/components/dashboard/recruitment-funnel-chart";
import type { ScoreBucket } from "@/components/dashboard/ai-score-distribution";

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

function buildFunnelData(breakdown: Record<string, number>): FunnelStage[] {
  const stages = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED"];
  return stages.map((stage) => ({
    stage,
    count: breakdown[stage] ?? 0,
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

function buildActivities(stats: DashboardStats, apps: ApplicationRow[]): ActivityItem[] {
  const items: ActivityItem[] = [];

  if (stats.recentApplications > 0) {
    items.push({
      id: "recent-apps",
      type: "application",
      title: `${stats.recentApplications} new applications`,
      description: "Received in the last 30 days",
      timestamp: new Date(),
      actor: "System",
    });
  }

  if (stats.upcomingInterviews > 0) {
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

  if (stats.hiredThisMonth > 0) {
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
  const funnelData = stats ? buildFunnelData(stats.stageBreakdown) : [];
  const scoreData = buildScoreBuckets(applications);
  const activities = stats ? buildActivities(stats, applications) : [];
  const offersPending = stats?.stageBreakdown?.OFFER ?? 0;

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
            value={stats?.totalCandidates ?? 0}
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
              title="Hiring Pipeline"
              description="Candidate progression through each stage"
            />
          </div>
          <CandidateSources />
        </div>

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

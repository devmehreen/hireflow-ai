import { prisma } from "@/lib/db/prisma";
import type { PipelineStage, Prisma } from "@prisma/client";
import type { AIRecommendation } from "@/components/dashboard/ai-recommendations";
import {
  SAMPLE_AI_RECOMMENDATIONS,
  SAMPLE_HIRING_PROGRESS,
  SAMPLE_SCORE_DISTRIBUTION,
} from "@/features/analytics/dashboard-sample-data";
import {
  buildHiringProgressFromHires,
  buildScoreBucketsFromScores,
  hasLiveHiringProgress,
  hasLiveRecommendations,
  hasLiveScoreDistribution,
} from "@/features/analytics/dashboard-widgets";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";
import { buildNextHiringDeadlineSummary } from "@/features/jobs/hiring-deadline";

export interface FunnelFilters {
  jobId?: string;
  from?: Date;
  to?: Date;
}

const PIPELINE_STAGES: PipelineStage[] = [
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "ASSESSMENT",
  "FINAL_INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
];

export class AnalyticsRepository {
  async getDashboardStats(organisationId: string) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const applicationWhere: Prisma.ApplicationWhereInput = {
      organisationId,
    };

    const scheduleSummary =
      await interviewRepository.getScheduleSummary(organisationId, { now });

    const [
      openJobs,
      totalCandidates,
      activeApplications,
      hiredThisMonth,
      avgAiScore,
      recentApplications,
      applicationsByStage,
    ] = await Promise.all([
      prisma.job.count({
        where: { organisationId, status: "OPEN" },
      }),
      prisma.candidate.count({ where: { organisationId } }),
      prisma.application.count({
        where: { organisationId, status: "ACTIVE" },
      }),
      prisma.application.count({
        where: {
          organisationId,
          status: "HIRED",
          hiredAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.application.aggregate({
        where: {
          organisationId,
          aiScore: { not: null },
        },
        _avg: { aiScore: true },
      }),
      prisma.application.count({
        where: {
          organisationId,
          appliedAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.application.groupBy({
        by: ["stage"],
        where: {
          organisationId,
          status: { not: "WITHDRAWN" },
        },
        _count: { id: true },
      }),
    ]);

    const stageBreakdown = PIPELINE_STAGES.reduce(
      (acc, stage) => {
        const found = applicationsByStage.find((s) => s.stage === stage);
        acc[stage] = found?._count.id ?? 0;
        return acc;
      },
      {} as Record<PipelineStage, number>
    );

    return {
      openJobs,
      totalCandidates,
      activeApplications,
      hiredThisMonth,
      interviewsToday: scheduleSummary.interviewsToday,
      upcomingInterviews: scheduleSummary.upcomingInterviews.length,
      upcomingInterviewList: scheduleSummary.upcomingInterviews,
      timezone: scheduleSummary.timezone,
      averageAiScore: Math.round(avgAiScore._avg.aiScore ?? 0),
      recentApplications,
      stageBreakdown,
    };
  }

  async getFunnelData(organisationId: string, filters: FunnelFilters = {}) {
    const where: Prisma.ApplicationWhereInput = {
      organisationId,
      ...(filters.jobId && { jobId: filters.jobId }),
      ...(filters.from || filters.to
        ? {
            appliedAt: {
              ...(filters.from && { gte: filters.from }),
              ...(filters.to && { lte: filters.to }),
            },
          }
        : {}),
    };

    const stageCounts = await prisma.application.groupBy({
      by: ["stage"],
      where,
      _count: { id: true },
    });

    const total = stageCounts.reduce((sum, s) => sum + s._count.id, 0);

    const funnel = PIPELINE_STAGES.filter((s) => s !== "REJECTED").map(
      (stage) => {
        const count =
          stageCounts.find((s) => s.stage === stage)?._count.id ?? 0;
        return {
          stage,
          count,
          percentage: total > 0 ? Math.round((count / total) * 100) : 0,
        };
      }
    );

    const rejected =
      stageCounts.find((s) => s.stage === "REJECTED")?._count.id ?? 0;

    return {
      total,
      rejected,
      funnel,
      conversionRate:
        total > 0
          ? Math.round(
              ((stageCounts.find((s) => s.stage === "HIRED")?._count.id ?? 0) /
                total) *
                100
            )
          : 0,
    };
  }

  async getTimeToHire(organisationId: string, jobId?: string) {
    const hiredApplications = await prisma.application.findMany({
      where: {
        organisationId,
        status: "HIRED",
        hiredAt: { not: null },
        ...(jobId && { jobId }),
      },
      select: {
        appliedAt: true,
        hiredAt: true,
        job: { select: { id: true, title: true } },
      },
    });

    if (hiredApplications.length === 0) {
      return {
        averageDays: 0,
        medianDays: 0,
        sampleSize: 0,
        byJob: [] as Array<{ jobId: string; title: string; averageDays: number; count: number }>,
      };
    }

    const daysToHire = hiredApplications.map((app) => {
      const days = Math.ceil(
        (app.hiredAt!.getTime() - app.appliedAt.getTime()) /
          (1000 * 60 * 60 * 24)
      );
      return { days, jobId: app.job.id, title: app.job.title };
    });

    const sorted = [...daysToHire.map((d) => d.days)].sort((a, b) => a - b);
    const averageDays = Math.round(
      sorted.reduce((sum, d) => sum + d, 0) / sorted.length
    );
    const medianDays = sorted[Math.floor(sorted.length / 2)];

    const byJobMap = new Map<
      string,
      { title: string; totalDays: number; count: number }
    >();

    for (const entry of daysToHire) {
      const existing = byJobMap.get(entry.jobId);
      if (existing) {
        existing.totalDays += entry.days;
        existing.count += 1;
      } else {
        byJobMap.set(entry.jobId, {
          title: entry.title,
          totalDays: entry.days,
          count: 1,
        });
      }
    }

    const byJob = Array.from(byJobMap.entries()).map(([jobId, data]) => ({
      jobId,
      title: data.title,
      averageDays: Math.round(data.totalDays / data.count),
      count: data.count,
    }));

    return {
      averageDays,
      medianDays,
      sampleSize: hiredApplications.length,
      byJob,
    };
  }

  async getNextHiringDeadline(organisationId: string) {
    const openJobs = await prisma.job.findMany({
      where: {
        organisationId,
        status: "OPEN",
        closingDate: { not: null },
      },
      select: {
        id: true,
        title: true,
        closingDate: true,
        status: true,
      },
      orderBy: { closingDate: "asc" },
    });

    return buildNextHiringDeadlineSummary(
      openJobs.map((job) => ({
        id: job.id,
        title: job.title,
        closingDate: job.closingDate!,
        status: job.status,
      }))
    );
  }

  async getDashboardWidgets(organisationId: string) {
    const [
      candidateCount,
      candidates,
      hiredApplications,
      jobMatchAnalyses,
    ] = await Promise.all([
      prisma.candidate.count({ where: { organisationId } }),
      prisma.candidate.findMany({
        where: { organisationId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          appliedRole: true,
          jobMatchAnalyses: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { matchScore: true, recommendation: true },
          },
          applications: {
            where: { aiScore: { not: null } },
            orderBy: { aiScore: "desc" },
            take: 1,
            select: { aiScore: true },
          },
        },
      }),
      prisma.application.findMany({
        where: {
          organisationId,
          status: "HIRED",
          hiredAt: { not: null },
        },
        select: { hiredAt: true },
      }),
      prisma.candidateJobMatchAnalysis.findMany({
        where: { organisationId },
        select: { candidateId: true, matchScore: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const useLiveRecommendations = hasLiveRecommendations(candidateCount);
    const useLiveHiringProgress = hasLiveHiringProgress(hiredApplications.length);

    const latestMatchByCandidate = new Map<string, number>();
    for (const analysis of jobMatchAnalyses) {
      if (!latestMatchByCandidate.has(analysis.candidateId)) {
        latestMatchByCandidate.set(analysis.candidateId, analysis.matchScore);
      }
    }

    const useLiveScoreDistribution = hasLiveScoreDistribution(
      latestMatchByCandidate.size
    );

    const liveRecommendations: AIRecommendation[] = candidates
      .map((candidate) => {
        const matchScore = candidate.jobMatchAnalyses[0]?.matchScore;
        const applicationScore = candidate.applications[0]?.aiScore;
        const score = Math.round(matchScore ?? applicationScore ?? 0);
        const reason =
          candidate.jobMatchAnalyses[0]?.recommendation ??
          (applicationScore != null
            ? "Ranked by AI screening score across active applications"
            : "Awaiting AI job match analysis");

        return {
          id: candidate.id,
          candidateName: `${candidate.firstName} ${candidate.lastName}`.trim(),
          role: candidate.appliedRole ?? "Candidate",
          score,
          reason:
            reason.length > 140 ? `${reason.slice(0, 137).trim()}…` : reason,
          sortScore: matchScore ?? applicationScore ?? -1,
        };
      })
      .sort((a, b) => b.sortScore - a.sortScore)
      .slice(0, 3)
      .map(({ sortScore: _sortScore, ...recommendation }) => recommendation);

    const liveHiringProgress = buildHiringProgressFromHires(
      hiredApplications
        .map((application) => application.hiredAt)
        .filter((date): date is Date => date != null)
    );

    const liveScoreDistribution = buildScoreBucketsFromScores([
      ...latestMatchByCandidate.values(),
    ]);

    return {
      recommendations: {
        data: useLiveRecommendations
          ? liveRecommendations
          : SAMPLE_AI_RECOMMENDATIONS,
        isSample: !useLiveRecommendations,
      },
      hiringProgress: {
        data: useLiveHiringProgress
          ? liveHiringProgress
          : SAMPLE_HIRING_PROGRESS,
        isSample: !useLiveHiringProgress,
      },
      scoreDistribution: {
        data: useLiveScoreDistribution
          ? liveScoreDistribution
          : SAMPLE_SCORE_DISTRIBUTION,
        isSample: !useLiveScoreDistribution,
      },
    };
  }
}

export const analyticsRepository = new AnalyticsRepository();

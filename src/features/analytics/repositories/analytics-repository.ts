import { prisma } from "@/lib/db/prisma";
import type { PipelineStage, Prisma } from "@prisma/client";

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

    const [
      openJobs,
      totalCandidates,
      activeApplications,
      hiredThisMonth,
      upcomingInterviews,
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
      prisma.interview.count({
        where: {
          application: { organisationId },
          status: { in: ["SCHEDULED", "CONFIRMED"] },
          scheduledAt: { gte: now },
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
        where: { organisationId, status: "ACTIVE" },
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
      upcomingInterviews,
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
}

export const analyticsRepository = new AnalyticsRepository();

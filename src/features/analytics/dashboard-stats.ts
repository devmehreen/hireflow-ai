export type TimeToHireByJob = {
  jobId: string;
  title: string;
  averageDays: number;
  count: number;
};

export type TimeToHireStats = {
  averageDays: number;
  medianDays: number;
  sampleSize: number;
  byJob: TimeToHireByJob[];
};

export type NextHiringDeadlineStats = {
  jobId: string | null;
  jobTitle: string | null;
  closingDate: string | null;
  daysRemaining: number | null;
  remainingLabel: string;
  dueDateLabel: string | null;
};

export type DashboardAnalyticsResponse = {
  openJobs: number;
  totalCandidates: number;
  activeApplications: number;
  hiredThisMonth: number;
  interviewsToday: number;
  upcomingInterviews: number;
  timezone: string;
  averageAiScore: number;
  recentApplications: number;
  stageBreakdown: Record<string, number>;
  nextHiringDeadline: NextHiringDeadlineStats;
  timeToHire: TimeToHireStats;
};

export const EMPTY_TIME_TO_HIRE: TimeToHireStats = {
  averageDays: 0,
  medianDays: 0,
  sampleSize: 0,
  byJob: [],
};

export function normalizeTimeToHire(
  value?: Partial<TimeToHireStats> | null
): TimeToHireStats {
  return {
    averageDays: value?.averageDays ?? 0,
    medianDays: value?.medianDays ?? 0,
    sampleSize: value?.sampleSize ?? 0,
    byJob: Array.isArray(value?.byJob) ? value.byJob : [],
  };
}

export function normalizeDashboardAnalyticsResponse(
  value: Partial<DashboardAnalyticsResponse> | null | undefined
): DashboardAnalyticsResponse {
  return {
    openJobs: value?.openJobs ?? 0,
    totalCandidates: value?.totalCandidates ?? 0,
    activeApplications: value?.activeApplications ?? 0,
    hiredThisMonth: value?.hiredThisMonth ?? 0,
    interviewsToday: value?.interviewsToday ?? 0,
    upcomingInterviews: value?.upcomingInterviews ?? 0,
    timezone: value?.timezone ?? "UTC",
    averageAiScore: value?.averageAiScore ?? 0,
    recentApplications: value?.recentApplications ?? 0,
    stageBreakdown: value?.stageBreakdown ?? {},
    nextHiringDeadline: value?.nextHiringDeadline ?? {
      jobId: null,
      jobTitle: null,
      closingDate: null,
      daysRemaining: null,
      remainingLabel: "No deadline set",
      dueDateLabel: null,
    },
    timeToHire: normalizeTimeToHire(value?.timeToHire),
  };
}

export type AnalyticsFunnelStage = {
  stage: string;
  count: number;
  percentage: number;
};

export type AnalyticsFunnelResponse = {
  total: number;
  rejected: number;
  conversionRate: number;
  funnel: AnalyticsFunnelStage[];
};

export type AnalyticsViewModel = {
  conversionRate: number;
  funnelTotal: number;
  funnelRejected: number;
  funnelChartData: Array<{ stage: string; count: number }>;
  timeToHire: TimeToHireStats;
  timeToHireByJob: TimeToHireByJob[];
};

export function buildAnalyticsViewModel(input: {
  stats?: Partial<DashboardAnalyticsResponse> | null;
  funnel?: Partial<AnalyticsFunnelResponse> | null;
}): AnalyticsViewModel {
  const stats = normalizeDashboardAnalyticsResponse(input.stats);
  const funnel = input.funnel;

  return {
    conversionRate: funnel?.conversionRate ?? 0,
    funnelTotal: funnel?.total ?? 0,
    funnelRejected: funnel?.rejected ?? 0,
    funnelChartData:
      funnel?.funnel?.map((stage) => ({
        stage: stage.stage,
        count: stage.count,
      })) ?? [],
    timeToHire: stats.timeToHire,
    timeToHireByJob: stats.timeToHire.byJob,
  };
}

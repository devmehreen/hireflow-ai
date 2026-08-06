import {
  buildAnalyticsViewModel,
  EMPTY_TIME_TO_HIRE,
  normalizeDashboardAnalyticsResponse,
  normalizeTimeToHire,
} from "@/features/analytics/dashboard-stats";

describe("normalizeTimeToHire", () => {
  it("returns empty defaults when timeToHire is missing from a legacy response", () => {
    expect(normalizeTimeToHire(undefined)).toEqual(EMPTY_TIME_TO_HIRE);
    expect(normalizeTimeToHire(null)).toEqual(EMPTY_TIME_TO_HIRE);
  });

  it("returns an empty byJob array when there are no hires", () => {
    expect(
      normalizeTimeToHire({
        averageDays: 0,
        medianDays: 0,
        sampleSize: 0,
        byJob: [],
      })
    ).toEqual(EMPTY_TIME_TO_HIRE);
  });

  it("preserves populated time-to-hire analytics", () => {
    expect(
      normalizeTimeToHire({
        averageDays: 18,
        medianDays: 16,
        sampleSize: 2,
        byJob: [
          {
            jobId: "job-1",
            title: "Registered Nurse",
            averageDays: 18,
            count: 2,
          },
        ],
      })
    ).toEqual({
      averageDays: 18,
      medianDays: 16,
      sampleSize: 2,
      byJob: [
        {
          jobId: "job-1",
          title: "Registered Nurse",
          averageDays: 18,
          count: 2,
        },
      ],
    });
  });
});

describe("normalizeDashboardAnalyticsResponse", () => {
  it("fills safe defaults for a newly created organisation", () => {
    expect(normalizeDashboardAnalyticsResponse({})).toMatchObject({
      openJobs: 0,
      totalCandidates: 0,
      activeApplications: 0,
      timeToHire: EMPTY_TIME_TO_HIRE,
    });
  });
});

describe("buildAnalyticsViewModel", () => {
  it("does not crash when timeToHire is missing from the stats payload", () => {
    const viewModel = buildAnalyticsViewModel({
      stats: {
        stageBreakdown: {},
        nextHiringDeadline: {
          jobId: null,
          jobTitle: null,
          closingDate: null,
          daysRemaining: null,
          remainingLabel: "No deadline set",
          dueDateLabel: null,
        },
      },
      funnel: {
        total: 0,
        rejected: 0,
        conversionRate: 0,
        funnel: [],
      },
    });

    expect(viewModel.timeToHire).toEqual(EMPTY_TIME_TO_HIRE);
    expect(viewModel.timeToHireByJob).toEqual([]);
    expect(viewModel.funnelTotal).toBe(0);
  });

  it("builds a populated analytics view model", () => {
    const viewModel = buildAnalyticsViewModel({
      stats: {
        timeToHire: {
          averageDays: 21,
          medianDays: 19,
          sampleSize: 3,
          byJob: [
            {
              jobId: "job-1",
              title: "Financial Analyst",
              averageDays: 21,
              count: 3,
            },
          ],
        },
      },
      funnel: {
        total: 12,
        rejected: 2,
        conversionRate: 25,
        funnel: [
          { stage: "APPLIED", count: 12, percentage: 100 },
          { stage: "HIRED", count: 3, percentage: 25 },
        ],
      },
    });

    expect(viewModel.timeToHire.averageDays).toBe(21);
    expect(viewModel.timeToHireByJob).toHaveLength(1);
    expect(viewModel.conversionRate).toBe(25);
    expect(viewModel.funnelChartData).toHaveLength(2);
  });
});

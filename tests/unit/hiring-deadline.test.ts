import {
  buildNextHiringDeadlineSummary,
  formatDeadlineRemainingLabel,
  formatExpectedHireDate,
  getCalendarDaysUntilDeadline,
  getHiringDeadlineStatus,
  selectNearestHiringDeadline,
} from "@/features/jobs/hiring-deadline";

const today = new Date(2026, 7, 1, 15, 30, 0);

describe("hiring deadline calculations", () => {
  it("shows correct days remaining for a future date", () => {
    const days = getCalendarDaysUntilDeadline(new Date(2026, 7, 22, 12, 0, 0), today);
    expect(days).toBe(21);
    expect(formatDeadlineRemainingLabel(days)).toBe("21 days");
  });

  it('shows "1 day" for tomorrow', () => {
    const days = getCalendarDaysUntilDeadline(new Date(2026, 7, 2, 12, 0, 0), today);
    expect(days).toBe(1);
    expect(formatDeadlineRemainingLabel(days)).toBe("1 day");
  });

  it('shows "Due today" for the current local date', () => {
    const days = getCalendarDaysUntilDeadline(new Date(2026, 7, 1, 23, 59, 0), today);
    expect(days).toBe(0);
    expect(formatDeadlineRemainingLabel(days)).toBe("Due today");
  });

  it("shows correct overdue days for a past date", () => {
    const days = getCalendarDaysUntilDeadline(new Date(2026, 6, 29, 12, 0, 0), today);
    expect(days).toBe(-3);
    expect(formatDeadlineRemainingLabel(days)).toBe("3 days overdue");
  });

  it("does not shift the saved date because of UTC conversion", () => {
    const storedAtLocalNoon = new Date(2026, 7, 22, 12, 0, 0).toISOString();
    expect(formatExpectedHireDate(storedAtLocalNoon)).toBe("22 Aug 2026");
    expect(getCalendarDaysUntilDeadline(storedAtLocalNoon, today)).toBe(21);
  });
});

describe("selectNearestHiringDeadline", () => {
  it("excludes jobs without an expected hire date", () => {
    const selected = selectNearestHiringDeadline(
      [
        {
          id: "job-a",
          title: "No date role",
          closingDate: null as unknown as Date,
        },
      ],
      today
    );

    expect(selected).toBeNull();
    expect(buildNextHiringDeadlineSummary([], today).remainingLabel).toBe(
      "No deadline set"
    );
  });

  it("selects the nearest future open-job deadline", () => {
    const selected = selectNearestHiringDeadline(
      [
        {
          id: "job-far",
          title: "Platform Engineer",
          closingDate: new Date(2026, 8, 15, 12, 0, 0),
        },
        {
          id: "job-near",
          title: "Senior Software Engineer",
          closingDate: new Date(2026, 7, 22, 12, 0, 0),
        },
      ],
      today
    );

    expect(selected?.jobId).toBe("job-near");
    expect(selected?.jobTitle).toBe("Senior Software Engineer");
    expect(selected?.daysRemaining).toBe(21);
  });

  it("prioritises the most overdue open job before future deadlines", () => {
    const selected = selectNearestHiringDeadline(
      [
        {
          id: "job-future",
          title: "Future role",
          closingDate: new Date(2026, 7, 22, 12, 0, 0),
        },
        {
          id: "job-overdue",
          title: "Overdue role",
          closingDate: new Date(2026, 6, 20, 12, 0, 0),
        },
        {
          id: "job-less-overdue",
          title: "Less overdue role",
          closingDate: new Date(2026, 6, 29, 12, 0, 0),
        },
      ],
      today
    );

    expect(selected?.jobId).toBe("job-overdue");
    expect(selected?.daysRemaining).toBeLessThan(0);
  });
});

describe("deadline status badges", () => {
  it("returns on track for more than 14 days remaining", () => {
    expect(getHiringDeadlineStatus(21, "OPEN")).toBe("on_track");
  });

  it("returns due soon for 1 to 14 days remaining", () => {
    expect(getHiringDeadlineStatus(14, "OPEN")).toBe("due_soon");
    expect(getHiringDeadlineStatus(1, "OPEN")).toBe("due_soon");
  });

  it("does not show overdue badge for closed jobs", () => {
    expect(getHiringDeadlineStatus(-2, "CLOSED")).toBeNull();
    expect(getHiringDeadlineStatus(-2, "ARCHIVED")).toBeNull();
  });
});

describe("buildNextHiringDeadlineSummary", () => {
  it("builds dashboard labels for the nearest deadline", () => {
    const summary = buildNextHiringDeadlineSummary(
      [
        {
          id: "job-1",
          title: "Senior Software Engineer",
          closingDate: new Date(2026, 7, 22, 12, 0, 0),
        },
      ],
      today
    );

    expect(summary.remainingLabel).toBe("21 days");
    expect(summary.jobTitle).toBe("Senior Software Engineer");
    expect(summary.dueDateLabel).toBe("Due 22 Aug 2026");
  });
});

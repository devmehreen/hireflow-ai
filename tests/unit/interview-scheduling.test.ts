import {
  getCalendarDayKeys,
  getLocalDateKey,
  getLocalDayBounds,
  isScheduledOnLocalDay,
  isUpcomingInterview,
  resolveTimezone,
  zonedTimeToUtc,
} from "@/features/interviews/interview-scheduling";

describe("interview scheduling timezone helpers", () => {
  const timeZone = "Europe/London";

  it("resolves organisation timezone with UTC fallback", () => {
    expect(resolveTimezone("Europe/London")).toBe("Europe/London");
    expect(resolveTimezone(null)).toBe("UTC");
  });

  it("counts interviews on the organisation local calendar day", () => {
    const reference = zonedTimeToUtc("2026-08-01", "15:00:00.000", timeZone);
    const { start, end } = getLocalDayBounds(reference, timeZone);

    const morningInterview = zonedTimeToUtc("2026-08-01", "09:00:00.000", timeZone);
    const tomorrowInterview = zonedTimeToUtc("2026-08-02", "09:00:00.000", timeZone);

    expect(morningInterview.getTime()).toBeGreaterThanOrEqual(start.getTime());
    expect(morningInterview.getTime()).toBeLessThanOrEqual(end.getTime());
    expect(tomorrowInterview.getTime()).toBeGreaterThan(end.getTime());

    expect(isScheduledOnLocalDay(morningInterview, reference, timeZone)).toBe(true);
    expect(isScheduledOnLocalDay(tomorrowInterview, reference, timeZone)).toBe(false);
  });

  it("treats a past interview today as not upcoming", () => {
    const now = zonedTimeToUtc("2026-08-01", "16:00:00.000", timeZone);
    const earlierToday = zonedTimeToUtc("2026-08-01", "10:00:00.000", timeZone);
    const laterToday = zonedTimeToUtc("2026-08-01", "18:00:00.000", timeZone);

    expect(
      isUpcomingInterview(earlierToday, "SCHEDULED", now)
    ).toBe(false);
    expect(
      isUpcomingInterview(laterToday, "SCHEDULED", now)
    ).toBe(true);
  });

  it("builds calendar day keys in the organisation timezone", () => {
    const reference = zonedTimeToUtc("2026-08-01", "12:00:00.000", timeZone);
    const keys = getCalendarDayKeys(reference, timeZone);

    expect(keys).toHaveLength(35);
    expect(keys).toContain(getLocalDateKey(reference, timeZone));
  });

  it("does not treat UTC midnight as the previous local day in London", () => {
    const utcMidnight = new Date("2026-08-01T00:00:00.000Z");
    expect(getLocalDateKey(utcMidnight, timeZone)).toBe("2026-08-01");
  });
});

describe("dashboard interviews today vs upcoming semantics", () => {
  const timeZone = "Europe/London";

  it("includes a morning interview in interviews today even after it has passed", () => {
    const now = zonedTimeToUtc("2026-08-01", "16:00:00.000", timeZone);
    const morningInterview = zonedTimeToUtc("2026-08-01", "10:00:00.000", timeZone);

    expect(isScheduledOnLocalDay(morningInterview, now, timeZone)).toBe(true);
    expect(isUpcomingInterview(morningInterview, "SCHEDULED", now)).toBe(false);
  });

  it("shows tomorrow's interview as upcoming but not interviews today", () => {
    const now = zonedTimeToUtc("2026-08-01", "16:00:00.000", timeZone);
    const tomorrowInterview = zonedTimeToUtc("2026-08-02", "10:00:00.000", timeZone);

    expect(isScheduledOnLocalDay(tomorrowInterview, now, timeZone)).toBe(false);
    expect(isUpcomingInterview(tomorrowInterview, "SCHEDULED", now)).toBe(true);
  });
});

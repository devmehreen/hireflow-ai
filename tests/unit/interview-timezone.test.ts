import {
  datetimeLocalToUtc,
  datetimeLocalToUtcIso,
  formatInterviewDateTime,
  formatInterviewTime,
  toDatetimeLocalValue,
} from "@/features/interviews/interview-display";
import { zonedTimeToUtc } from "@/features/interviews/interview-scheduling";
import { formatInterviewScheduleDateTime } from "@/lib/notifications/targeted-notifications";

const LONDON = "Europe/London";

describe("interview datetime timezone consistency", () => {
  describe("August BST (02:05 wall clock)", () => {
    const utcInstant = zonedTimeToUtc("2026-08-09", "02:05:00.000", LONDON);

    it("stores the correct UTC instant for 02:05 Europe/London in August", () => {
      expect(utcInstant.toISOString()).toBe("2026-08-09T01:05:00.000Z");
    });

    it("shows 02:05 in details and edit form for the same instant", () => {
      const details = formatInterviewDateTime(utcInstant, LONDON, {
        weekday: "short",
      });
      const editValue = toDatetimeLocalValue(utcInstant, LONDON);

      expect(details).toContain("02:05");
      expect(details).toContain("9 August 2026");
      expect(editValue).toBe("2026-08-09T02:05");
    });

    it("round-trips datetime-local through UTC without drift", () => {
      const local = toDatetimeLocalValue(utcInstant, LONDON);
      const roundTrip = datetimeLocalToUtc(local, LONDON);

      expect(roundTrip.getTime()).toBe(utcInstant.getTime());
      expect(datetimeLocalToUtcIso(local, LONDON)).toBe(utcInstant.toISOString());
    });

    it("matches notification formatting for the same instant", () => {
      const notification = formatInterviewScheduleDateTime(utcInstant, LONDON);
      const detailsTime = formatInterviewTime(utcInstant, LONDON);

      expect(notification).toContain("02:05");
      expect(notification).toContain("9 Aug 2026");
      expect(detailsTime).toBe("02:05");
    });
  });

  describe("January GMT (14:00 wall clock)", () => {
    const utcInstant = zonedTimeToUtc("2026-01-15", "14:00:00.000", LONDON);

    it("stores 14:00 GMT as 14:00 UTC in winter", () => {
      expect(utcInstant.toISOString()).toBe("2026-01-15T14:00:00.000Z");
    });

    it("displays 14:00 in details and edit form", () => {
      expect(toDatetimeLocalValue(utcInstant, LONDON)).toBe("2026-01-15T14:00");
      expect(formatInterviewTime(utcInstant, LONDON)).toBe("14:00");
    });
  });

  describe("DST boundaries", () => {
    it("handles the day before BST begins (GMT)", () => {
      const instant = zonedTimeToUtc("2026-03-28", "10:00:00.000", LONDON);
      expect(toDatetimeLocalValue(instant, LONDON)).toBe("2026-03-28T10:00");
      expect(datetimeLocalToUtc("2026-03-28T10:00", LONDON).toISOString()).toBe(
        instant.toISOString()
      );
    });

    it("handles the day after BST begins", () => {
      const instant = zonedTimeToUtc("2026-03-30", "10:00:00.000", LONDON);
      expect(toDatetimeLocalValue(instant, LONDON)).toBe("2026-03-30T10:00");
      expect(instant.toISOString()).toBe("2026-03-30T09:00:00.000Z");
    });

    it("handles the day before BST ends (still BST)", () => {
      const instant = zonedTimeToUtc("2026-10-24", "10:00:00.000", LONDON);
      expect(toDatetimeLocalValue(instant, LONDON)).toBe("2026-10-24T10:00");
      expect(instant.toISOString()).toBe("2026-10-24T09:00:00.000Z");
    });

    it("handles the day after BST ends (GMT)", () => {
      const instant = zonedTimeToUtc("2026-10-26", "10:00:00.000", LONDON);
      expect(toDatetimeLocalValue(instant, LONDON)).toBe("2026-10-26T10:00");
      expect(instant.toISOString()).toBe("2026-10-26T10:00:00.000Z");
    });
  });

  describe("save without changes", () => {
    it("does not shift the stored timestamp when reopening edit and saving", () => {
      const original = zonedTimeToUtc("2026-08-09", "02:05:00.000", LONDON);
      const formValue = toDatetimeLocalValue(original, LONDON);
      const resubmitted = datetimeLocalToUtcIso(formValue, LONDON);

      expect(resubmitted).toBe(original.toISOString());
    });
  });

  describe("browser vs organisation timezone independence", () => {
    it("interprets datetime-local in organisation timezone, not UTC offset hacks", () => {
      const iso = datetimeLocalToUtcIso("2026-08-09T02:05", LONDON);
      expect(iso).toBe("2026-08-09T01:05:00.000Z");
    });

    it("uses organisation timezone for display regardless of simulated server UTC", () => {
      const utcInstant = new Date("2026-08-09T01:05:00.000Z");
      expect(toDatetimeLocalValue(utcInstant, LONDON)).toBe("2026-08-09T02:05");
      expect(toDatetimeLocalValue(utcInstant, "UTC")).toBe("2026-08-09T01:05");
    });
  });

  describe("cross-organisation isolation", () => {
    it("formats the same UTC instant differently per organisation timezone", () => {
      const utcInstant = new Date("2026-08-09T12:00:00.000Z");
      expect(formatInterviewTime(utcInstant, "Europe/London")).toBe("13:00");
      expect(formatInterviewTime(utcInstant, "America/New_York")).toBe("08:00");
    });
  });
});

describe("schedule form payload", () => {
  it("converts entered local wall time to canonical UTC once", () => {
    expect(datetimeLocalToUtcIso("2026-08-09T02:05", LONDON)).toBe(
      "2026-08-09T01:05:00.000Z"
    );
  });
});

import type { InterviewStatus } from "@prisma/client";

export const ACTIVE_INTERVIEW_STATUSES: InterviewStatus[] = [
  "SCHEDULED",
  "CONFIRMED",
];

export const DEFAULT_TIMEZONE =
  (typeof process !== "undefined" && process.env.APP_TIMEZONE) ||
  (typeof process !== "undefined" && process.env.TZ) ||
  "UTC";

export function resolveTimezone(timezone?: string | null): string {
  if (timezone?.trim()) return timezone.trim();
  return DEFAULT_TIMEZONE;
}

/** YYYY-MM-DD for a UTC instant in the given IANA timezone. */
export function getLocalDateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getLocalDateParts(
  date: Date,
  timeZone: string
): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
  };
}

function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  const asUtc = Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour"),
    read("minute"),
    read("second")
  );

  return asUtc - date.getTime();
}

/** Wall-clock time in `timeZone` converted to a UTC Date. */
export function zonedTimeToUtc(
  dateKey: string,
  time: string,
  timeZone: string
): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute, secondPart] = time.split(":");
  const [secondText, msText = "0"] = secondPart.split(".");
  const second = Number(secondText);
  const ms = Number(msText.padEnd(3, "0").slice(0, 3));

  let utc = Date.UTC(year, month - 1, day, Number(hour), Number(minute), second, ms);

  for (let attempt = 0; attempt < 3; attempt++) {
    const offset = getTimezoneOffsetMs(new Date(utc), timeZone);
    const adjusted =
      Date.UTC(year, month - 1, day, Number(hour), Number(minute), second, ms) -
      offset;
    if (adjusted === utc) break;
    utc = adjusted;
  }

  return new Date(utc);
}

export function getLocalDayBounds(
  reference: Date,
  timeZone: string
): { start: Date; end: Date } {
  const dateKey = getLocalDateKey(reference, timeZone);
  return {
    start: zonedTimeToUtc(dateKey, "00:00:00.000", timeZone),
    end: zonedTimeToUtc(dateKey, "23:59:59.999", timeZone),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Inclusive UTC range covering calendar months in the organisation timezone. */
export function getLocalMonthRange(
  reference: Date,
  timeZone: string,
  monthSpan = 2
): { start: Date; end: Date } {
  const { year, month } = getLocalDateParts(reference, timeZone);
  const startKey = `${year}-${String(month).padStart(2, "0")}-01`;
  const start = zonedTimeToUtc(startKey, "00:00:00.000", timeZone);

  let endYear = year;
  let endMonth = month + monthSpan - 1;
  while (endMonth > 12) {
    endMonth -= 12;
    endYear += 1;
  }

  const lastDay = daysInMonth(endYear, endMonth);
  const endKey = `${endYear}-${String(endMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const end = zonedTimeToUtc(endKey, "23:59:59.999", timeZone);

  return { start, end };
}

export function isScheduledOnLocalDay(
  scheduledAt: Date | string,
  reference: Date | string,
  timeZone: string
): boolean {
  const scheduled =
    typeof scheduledAt === "string" ? new Date(scheduledAt) : scheduledAt;
  const referenceKey =
    typeof reference === "string"
      ? reference
      : getLocalDateKey(reference, timeZone);
  return getLocalDateKey(scheduled, timeZone) === referenceKey;
}

function getWeekdayInTimezone(date: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekday] ?? 0;
}

function addDaysToDateKey(
  dateKey: string,
  days: number,
  timeZone: string
): string {
  const instant = zonedTimeToUtc(dateKey, "12:00:00.000", timeZone);
  const shifted = new Date(instant.getTime() + days * 86_400_000);
  return getLocalDateKey(shifted, timeZone);
}

/** 35 YYYY-MM-DD keys for a month grid in the organisation timezone. */
export function getCalendarDayKeys(reference: Date, timeZone: string): string[] {
  const { year, month } = getLocalDateParts(reference, timeZone);
  const monthStartKey = `${year}-${String(month).padStart(2, "0")}-01`;
  const firstInstant = zonedTimeToUtc(monthStartKey, "12:00:00.000", timeZone);
  const startOffset = getWeekdayInTimezone(firstInstant, timeZone);
  const days: string[] = [];

  for (let index = 0; index < 35; index++) {
    days.push(addDaysToDateKey(monthStartKey, index - startOffset, timeZone));
  }

  return days;
}

export function isCurrentMonthDay(dateKey: string, reference: Date, timeZone: string): boolean {
  const { year, month } = getLocalDateParts(reference, timeZone);
  const currentPrefix = `${year}-${String(month).padStart(2, "0")}`;
  return dateKey.startsWith(currentPrefix);
}

export function isUpcomingInterview(
  scheduledAt: Date | string,
  status: InterviewStatus,
  now: Date = new Date()
): boolean {
  if (!ACTIVE_INTERVIEW_STATUSES.includes(status)) return false;
  const scheduled =
    typeof scheduledAt === "string" ? new Date(scheduledAt) : scheduledAt;
  return scheduled.getTime() >= now.getTime();
}

export function compareScheduledAt(
  a: Date | string,
  b: Date | string
): number {
  const left = typeof a === "string" ? new Date(a).getTime() : a.getTime();
  const right = typeof b === "string" ? new Date(b).getTime() : b.getTime();
  return left - right;
}

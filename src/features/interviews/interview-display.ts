import { zonedTimeToUtc } from "@/features/interviews/interview-scheduling";

export const INTERVIEW_TYPE_LABELS: Record<string, string> = {
  PHONE: "Phone",
  VIDEO: "Video",
  IN_PERSON: "In person",
  PANEL: "Panel",
  TECHNICAL: "Technical",
  BEHAVIOURAL: "Behavioural",
};

export function formatInterviewDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${hours}h ${remainder}m`;
}

/**
 * Format a UTC instant as a value for `<input type="datetime-local">` in the
 * given IANA timezone (organisation timezone). Never uses browser-local getters.
 */
export function toDatetimeLocalValue(
  value: Date | string,
  timezone: string
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  let hour = read("hour");
  if (hour === "24") {
    hour = "00";
  }

  return `${read("year")}-${read("month")}-${read("day")}T${hour}:${read("minute")}`;
}

/**
 * Convert a datetime-local wall-clock value in the organisation timezone to UTC.
 */
export function datetimeLocalToUtc(
  datetimeLocal: string,
  timezone: string
): Date {
  const [datePart, timePart] = datetimeLocal.split("T");
  if (!datePart || !timePart) {
    throw new Error("Invalid datetime-local value");
  }

  const [hour, minute] = timePart.split(":");
  return zonedTimeToUtc(
    datePart,
    `${hour ?? "00"}:${minute ?? "00"}:00.000`,
    timezone
  );
}

/** ISO-8601 UTC string for API payloads from a datetime-local input. */
export function datetimeLocalToUtcIso(
  datetimeLocal: string,
  timezone: string
): string {
  return datetimeLocalToUtc(datetimeLocal, timezone).toISOString();
}

export function formatInterviewDateTime(
  value: Date | string,
  timezone: string,
  options?: Intl.DateTimeFormatOptions
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
    ...options,
  }).format(date);
}

export function formatInterviewTime(
  value: Date | string,
  timezone: string
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
  }).format(date);
}

export function appendCancellationNote(
  existingNotes: string | null | undefined,
  reason?: string
): string | null {
  const trimmedReason = reason?.trim();
  if (!trimmedReason) {
    return existingNotes ?? null;
  }

  const prefix = `Cancellation reason: ${trimmedReason}`;
  return existingNotes?.trim()
    ? `${existingNotes.trim()}\n\n${prefix}`
    : prefix;
}

export type HiringDeadlineStatus =
  | "on_track"
  | "due_soon"
  | "due_today"
  | "overdue";

export type HiringDeadlineJob = {
  id: string;
  title: string;
  closingDate: Date | string;
  status?: string;
};

export type SelectedHiringDeadline = {
  jobId: string;
  jobTitle: string;
  closingDate: Date;
  daysRemaining: number;
};

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function toLocalCalendarDate(date: Date | string): Date {
  const value = typeof date === "string" ? new Date(date) : date;
  return startOfLocalDay(value);
}

export function getCalendarDaysUntilDeadline(
  deadline: Date | string,
  today: Date = new Date()
): number {
  const deadlineDay = startOfLocalDay(
    typeof deadline === "string" ? new Date(deadline) : deadline
  );
  const todayDay = startOfLocalDay(today);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  return Math.round(
    (deadlineDay.getTime() - todayDay.getTime()) / millisecondsPerDay
  );
}

export function formatExpectedHireDate(
  date: Date | string,
  locale = "en-GB"
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}

export function formatDeadlineRemainingLabel(daysRemaining: number): string {
  if (daysRemaining > 1) return `${daysRemaining} days`;
  if (daysRemaining === 1) return "1 day";
  if (daysRemaining === 0) return "Due today";
  return `${Math.abs(daysRemaining)} days overdue`;
}

export function formatDeadlineDueLabel(date: Date | string): string {
  return `Due ${formatExpectedHireDate(date)}`;
}

export function getHiringDeadlineStatus(
  daysRemaining: number,
  jobStatus?: string
): HiringDeadlineStatus | null {
  if (jobStatus && jobStatus !== "OPEN") {
    return null;
  }

  if (daysRemaining < 0) return "overdue";
  if (daysRemaining === 0) return "due_today";
  if (daysRemaining <= 14) return "due_soon";
  return "on_track";
}

export function getHiringDeadlineStatusLabel(
  status: HiringDeadlineStatus
): string {
  switch (status) {
    case "on_track":
      return "On track";
    case "due_soon":
      return "Due soon";
    case "due_today":
      return "Due today";
    case "overdue":
      return "Overdue";
  }
}

export function selectNearestHiringDeadline(
  jobs: HiringDeadlineJob[],
  today: Date = new Date()
): SelectedHiringDeadline | null {
  const eligible = jobs
    .filter((job) => job.closingDate != null)
    .map((job) => ({
      jobId: job.id,
      jobTitle: job.title,
      closingDate: toLocalCalendarDate(job.closingDate),
      daysRemaining: getCalendarDaysUntilDeadline(job.closingDate, today),
    }));

  if (eligible.length === 0) {
    return null;
  }

  const overdue = eligible.filter((job) => job.daysRemaining < 0);
  const pool =
    overdue.length > 0
      ? overdue.sort((a, b) => a.daysRemaining - b.daysRemaining)
      : eligible.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return pool[0] ?? null;
}

export function buildNextHiringDeadlineSummary(
  jobs: HiringDeadlineJob[],
  today: Date = new Date()
) {
  const selected = selectNearestHiringDeadline(jobs, today);

  if (!selected) {
    return {
      jobId: null,
      jobTitle: null,
      closingDate: null,
      daysRemaining: null,
      remainingLabel: "No deadline set",
      dueDateLabel: null,
    };
  }

  return {
    jobId: selected.jobId,
    jobTitle: selected.jobTitle,
    closingDate: selected.closingDate.toISOString(),
    daysRemaining: selected.daysRemaining,
    remainingLabel: formatDeadlineRemainingLabel(selected.daysRemaining),
    dueDateLabel: formatDeadlineDueLabel(selected.closingDate),
  };
}

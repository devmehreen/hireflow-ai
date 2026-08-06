export const MAX_YEARS_OF_EXPERIENCE = 60;

export const CONFLICT_WARNING_THRESHOLD_YEARS = 3;

export type YearsExperienceSource =
  | "explicit_statement"
  | "employment_dates"
  | "unknown";

export type EmploymentLike = {
  startDate?: string | null;
  endDate?: string | null;
  current?: boolean | null;
  title?: string | null;
  company?: string | null;
  description?: string | null;
};

export type ResolvedYearsExperience = {
  yearsExperience: number | null;
  yearsExperienceSource: YearsExperienceSource;
  yearsExperienceEvidence: string | null;
  conflictWarning?: string;
};

type DatePoint = { year: number; month: number };
type EmploymentRange = { start: DatePoint; end: DatePoint };

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
};

const EXPERIENCE_CONTEXT = "(?:[\\w-]+\\s+){0,4}experience";

const NUMBER_PATTERN =
  "(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty)";

const EXPLICIT_EXPERIENCE_PATTERNS: Array<{
  regex: RegExp;
  conservative?: "floor_stated" | "minus_one";
}> = [
  {
    regex: new RegExp(
      `\\b(?:over|more than)\\s+${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
  {
    regex: new RegExp(
      `\\b(?:nearly|almost)\\s+${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\b`,
      "i"
    ),
    conservative: "minus_one",
  },
  {
    regex: new RegExp(
      `\\b${NUMBER_PATTERN}\\+\\s*(?:years?|yrs?)\\s+(?:of\\s+)?${EXPERIENCE_CONTEXT}\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
  {
    regex: new RegExp(
      `\\b${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\s+(?:of\\s+)?${EXPERIENCE_CONTEXT}\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
  {
    regex: new RegExp(
      `\\b${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\s+in\\s+[\\w\\s-]{2,40}\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
  {
    regex: new RegExp(
      `\\bwith\\s+${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\s+(?:of\\s+)?(?:professional\\s+)?experience\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
  {
    regex: new RegExp(
      `\\b${NUMBER_PATTERN}\\+?\\s*(?:years?|yrs?)\\s+(?:of\\s+)?(?:professional\\s+)?experience\\b`,
      "i"
    ),
    conservative: "floor_stated",
  },
];

function parseNumberToken(token: string): number | null {
  const numeric = Number(token);
  if (Number.isInteger(numeric) && numeric >= 0 && numeric <= MAX_YEARS_OF_EXPERIENCE) {
    return numeric;
  }

  const word = token.toLowerCase();
  const mapped = NUMBER_WORDS[word];
  if (mapped != null && mapped <= MAX_YEARS_OF_EXPERIENCE) {
    return mapped;
  }

  return null;
}

export function validateYearsOfExperience(value: number | null | undefined): number | null {
  if (value == null) return null;
  if (!Number.isFinite(value) || value < 0 || value > MAX_YEARS_OF_EXPERIENCE) {
    return null;
  }
  return Math.floor(value);
}

function parseYearMonth(value: string | null | undefined): DatePoint | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  if (/present|current|now|ongoing/i.test(trimmed)) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }

  const yearMonthMatch = trimmed.match(
    /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{4})$/i
  );
  if (yearMonthMatch) {
    const month = MONTHS[yearMonthMatch[1].toLowerCase()];
    return { year: Number(yearMonthMatch[2]), month };
  }

  const monthYearMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})$/);
  if (monthYearMatch) {
    return { year: Number(monthYearMatch[1]), month: Number(monthYearMatch[2]) - 1 };
  }

  const yearMatch = trimmed.match(/\b(19|20)\d{2}\b/);
  if (yearMatch) {
    return { year: Number(yearMatch[0]), month: 0 };
  }

  return null;
}

function toMonthIndex(point: DatePoint) {
  return point.year * 12 + point.month;
}

function monthsBetween(start: DatePoint, end: DatePoint) {
  return Math.max(0, toMonthIndex(end) - toMonthIndex(start));
}

function stripNonExperienceSections(text: string) {
  const sectionBoundary =
    /\n\s*(?:education|qualifications?|certifications?|licenses?|licences?|training|awards?|references?)\s*:?\s*\n/i;

  let cleaned = text;
  for (const header of [
    /education[\s\S]*?(?=\n\s*(?:experience|employment|work history|skills|projects|certifications|references)\b|$)/gi,
    /qualifications?[\s\S]*?(?=\n\s*(?:experience|employment|work history|skills|projects|certifications|references)\b|$)/gi,
    /certifications?[\s\S]*?(?=\n\s*(?:experience|employment|work history|skills|projects|education|references)\b|$)/gi,
  ]) {
    cleaned = cleaned.replace(header, "\n");
  }

  if (sectionBoundary.test(cleaned)) {
    cleaned = cleaned.replace(sectionBoundary, "\n");
  }

  return cleaned;
}

function buildExperienceSearchText(input: {
  professionalSummary?: string | null;
  cvText?: string | null;
  employmentHistory?: EmploymentLike[];
}) {
  const parts = [
    input.professionalSummary?.trim(),
    input.cvText?.trim(),
    ...(input.employmentHistory ?? []).flatMap((entry) => [
      entry.description?.trim(),
      entry.title?.trim(),
    ]),
  ].filter(Boolean) as string[];

  return stripNonExperienceSections(parts.join("\n"));
}

export function extractExplicitYearsFromText(text?: string | null): {
  years: number;
  evidence: string;
} | null {
  const source = text?.trim();
  if (!source) return null;

  for (const pattern of EXPLICIT_EXPERIENCE_PATTERNS) {
    const match = source.match(pattern.regex);
    if (!match?.[1]) continue;

    const parsed = parseNumberToken(match[1]);
    if (parsed == null) continue;

    let years = parsed;
    if (pattern.conservative === "minus_one") {
      years = Math.max(1, parsed - 1);
    }

    const validatedYears = validateYearsOfExperience(years);
    if (validatedYears == null) continue;

    return {
      years: validatedYears,
      evidence: match[0].trim(),
    };
  }

  return null;
}

function mergeEmploymentRanges(ranges: EmploymentRange[]): EmploymentRange[] {
  if (!ranges.length) return [];

  const sorted = [...ranges].sort(
    (left, right) => toMonthIndex(left.start) - toMonthIndex(right.start)
  );

  const merged: EmploymentRange[] = [sorted[0]];

  for (let index = 1; index < sorted.length; index += 1) {
    const current = sorted[index];
    const last = merged[merged.length - 1];

    if (toMonthIndex(current.start) <= toMonthIndex(last.end)) {
      if (toMonthIndex(current.end) > toMonthIndex(last.end)) {
        last.end = current.end;
      }
      continue;
    }

    merged.push({ ...current });
  }

  return merged;
}

export function computeYearsFromEmploymentHistory(
  employmentHistory: EmploymentLike[]
): { years: number; evidence: string } | null {
  if (!employmentHistory.length) return null;

  const ranges = employmentHistory
    .map((entry) => {
      const start = parseYearMonth(entry.startDate);
      if (!start) return null;

      const end = entry.current
        ? parseYearMonth("Present")
        : parseYearMonth(entry.endDate) ?? parseYearMonth("Present");

      if (!end || toMonthIndex(end) < toMonthIndex(start)) return null;

      return { start, end };
    })
    .filter((range): range is EmploymentRange => range != null);

  if (!ranges.length) return null;

  const merged = mergeEmploymentRanges(ranges);
  const totalMonths = merged.reduce(
    (sum, range) => sum + monthsBetween(range.start, range.end),
    0
  );

  if (totalMonths <= 0) return null;

  const years = validateYearsOfExperience(Math.floor(totalMonths / 12));
  if (years == null) return null;

  const evidence = merged
    .map(
      (range) =>
        `${range.start.year}${range.start.month ? `-${String(range.start.month + 1).padStart(2, "0")}` : ""} to ${range.end.year}${range.end.month ? `-${String(range.end.month + 1).padStart(2, "0")}` : ""}`
    )
    .join("; ");

  return { years, evidence: `Employment dates: ${evidence}` };
}

/** @deprecated Use extractExplicitYearsFromText via resolveYearsOfExperience */
export function extractYearsFromSummary(summary?: string | null): number | null {
  return extractExplicitYearsFromText(summary)?.years ?? null;
}

export function resolveYearsOfExperience(input: {
  employmentHistory?: EmploymentLike[];
  professionalSummary?: string | null;
  cvText?: string | null;
}): ResolvedYearsExperience {
  const searchText = buildExperienceSearchText(input);
  const explicit = extractExplicitYearsFromText(searchText);
  const fromEmployment = computeYearsFromEmploymentHistory(input.employmentHistory ?? []);

  if (explicit) {
    let conflictWarning: string | undefined;

    if (
      fromEmployment &&
      fromEmployment.years - explicit.years >= CONFLICT_WARNING_THRESHOLD_YEARS
    ) {
      conflictWarning = `Explicit statement (${explicit.years} years) differs from employment timeline estimate (${fromEmployment.years} years). Explicit value used for review.`;

      if (process.env.NODE_ENV === "development") {
        console.warn("[years-of-experience]", conflictWarning);
      }
    }

    return {
      yearsExperience: explicit.years,
      yearsExperienceSource: "explicit_statement",
      yearsExperienceEvidence: explicit.evidence,
      conflictWarning,
    };
  }

  if (fromEmployment) {
    return {
      yearsExperience: fromEmployment.years,
      yearsExperienceSource: "employment_dates",
      yearsExperienceEvidence: fromEmployment.evidence,
    };
  }

  return {
    yearsExperience: null,
    yearsExperienceSource: "unknown",
    yearsExperienceEvidence: null,
  };
}

export function formatCandidateExperience(yearsOfExperience: number | null | undefined) {
  if (yearsOfExperience == null) {
    return "Experience unavailable";
  }

  return `${yearsOfExperience} ${yearsOfExperience === 1 ? "year" : "years"} experience`;
}

export function attachResolvedYearsToCvAnalysis<
  T extends {
    yearsOfExperience?: number | null;
    yearsExperience?: number | null;
    yearsExperienceSource?: YearsExperienceSource;
    yearsExperienceEvidence?: string | null;
    employmentHistory?: EmploymentLike[];
    professionalSummary?: string | null;
  },
>(analysis: T, cvText?: string | null) {
  const resolved = resolveYearsOfExperience({
    employmentHistory: analysis.employmentHistory ?? [],
    professionalSummary: analysis.professionalSummary,
    cvText,
  });

  return {
    ...analysis,
    yearsExperience: resolved.yearsExperience,
    yearsExperienceSource: resolved.yearsExperienceSource,
    yearsExperienceEvidence: resolved.yearsExperienceEvidence,
    yearsOfExperience: resolved.yearsExperience,
    ...(resolved.conflictWarning ? { yearsExperienceConflictWarning: resolved.conflictWarning } : {}),
  };
}

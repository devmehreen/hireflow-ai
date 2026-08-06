import type { JobInput, JobUpdateInput } from "@/lib/validations";

export type JobRecordForForm = {
  title: string;
  description: string;
  department: string | null;
  industry: string | null;
  status?: string;
  employmentType: JobInput["employmentType"];
  workArrangement: JobInput["workArrangement"];
  location: string | null;
  country: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  requiredQualifications: string[];
  preferredQualifications: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  experienceMin: number | null;
  experienceMax: number | null;
  benefits: string[];
  closingDate: Date | string | null;
  headcount: number | null;
};

export function formatDateForInput(
  date: Date | string | null | undefined
): string {
  if (!date) return "";

  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return "";

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateInputToIso(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;

  return new Date(year, month - 1, day, 12, 0, 0, 0).toISOString();
}

export function optionalNumber(value: unknown): number | undefined {
  if (value === "" || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function jobToFormValues(job: JobRecordForForm): JobInput {
  return {
    title: job.title,
    description: job.description,
    department: job.department ?? "",
    industry: job.industry ?? "",
    employmentType: job.employmentType,
    workArrangement: job.workArrangement,
    location: job.location ?? "",
    country: job.country ?? "",
    salaryMin: job.salaryMin ?? undefined,
    salaryMax: job.salaryMax ?? undefined,
    salaryCurrency: job.salaryCurrency ?? "GBP",
    requiredQualifications: job.requiredQualifications ?? [],
    preferredQualifications: job.preferredQualifications ?? [],
    requiredSkills: job.requiredSkills ?? [],
    preferredSkills: job.preferredSkills ?? [],
    experienceMin: job.experienceMin ?? undefined,
    experienceMax: job.experienceMax ?? undefined,
    benefits: job.benefits ?? [],
    closingDate: job.closingDate
      ? parseDateInputToIso(formatDateForInput(job.closingDate))
      : undefined,
    headcount: job.headcount ?? 1,
  };
}

export function commaSeparated(values: string[] | undefined): string {
  return (values ?? []).join(", ");
}

export const JOB_FORM_CREATE_DEFAULTS: JobInput = {
  title: "",
  description: "",
  department: "",
  industry: "",
  employmentType: "FULL_TIME",
  workArrangement: "HYBRID",
  location: "",
  country: "GB",
  salaryCurrency: "GBP",
  requiredQualifications: [],
  preferredQualifications: [],
  requiredSkills: [],
  preferredSkills: [],
  benefits: [],
  headcount: 1,
};

export function formValuesToJobPayload(
  data: JobInput,
  closingDateInput?: string
): JobUpdateInput {
  const closingDate =
    closingDateInput === undefined
      ? data.closingDate
      : closingDateInput.trim() === ""
        ? null
        : parseDateInputToIso(closingDateInput);

  return {
    ...data,
    department: data.department?.trim() || undefined,
    industry: data.industry?.trim() || undefined,
    location: data.location?.trim() || undefined,
    country: data.country?.trim() || undefined,
    closingDate,
  };
}

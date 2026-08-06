import type { CvAnalysisResult } from "@/lib/validations/cv-analysis";
import type { CandidateCreateInput } from "@/lib/validations";
import { CANDIDATE_SOURCES } from "@/features/candidates/types";
import { resolveYearsOfExperience } from "@/features/candidates/years-of-experience";

const FORM_FIELD_LABELS: Record<string, string> = {
  fullName: "Full name",
  email: "Email",
  phone: "Phone",
  location: "Location",
  currentJobTitle: "Current job title",
  company: "Company",
  appliedRole: "Applied role",
  employmentType: "Employment type",
  yearsOfExperience: "Years of experience",
  skills: "Skills",
  summary: "Professional summary",
  recruiterNotes: "Recruiter notes",
};

function normaliseSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const skill of skills) {
    const trimmed = skill.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function buildSupplementaryNotes(data: CvAnalysisResult): string {
  const sections: string[] = [];

  if (data.languages.length > 0) {
    sections.push(`Languages: ${data.languages.join(", ")}`);
  }
  if (data.certifications.length > 0) {
    sections.push(`Certifications: ${data.certifications.join(", ")}`);
  }
  if (data.education.length > 0) {
    const edu = data.education
      .map((e) => {
        const parts = [e.degree, e.field, e.institution].filter(Boolean);
        const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");
        return `- ${parts.join(", ")}${dates ? ` (${dates})` : ""}`;
      })
      .join("\n");
    sections.push(`Education:\n${edu}`);
  }
  if (data.employmentHistory.length > 0) {
    const jobs = data.employmentHistory
      .map((e) => {
        const dates = [e.startDate, e.endDate ?? (e.current ? "Present" : undefined)]
          .filter(Boolean)
          .join(" – ");
        return `- ${e.title} at ${e.company}${dates ? ` (${dates})` : ""}`;
      })
      .join("\n");
    sections.push(`Employment history:\n${jobs}`);
  }
  if (data.projects.length > 0) {
    const projects = data.projects
      .map((p) => `- ${p.name}${p.description ? `: ${p.description}` : ""}`)
      .join("\n");
    sections.push(`Projects:\n${projects}`);
  }

  if (sections.length === 0) return "";
  return `[AI-extracted details — review before saving]\n${sections.join("\n\n")}`;
}

export function mapCvAnalysisToFormFields(
  data: CvAnalysisResult
): Partial<CandidateCreateInput> {
  const mapped: Partial<CandidateCreateInput> = {};

  if (data.fullName?.trim()) mapped.fullName = data.fullName.trim();
  if (data.email?.trim()) mapped.email = data.email.trim().toLowerCase();
  if (data.phone?.trim()) mapped.phone = data.phone.trim();
  if (data.location?.trim()) mapped.location = data.location.trim();
  if (data.currentJobTitle?.trim()) mapped.currentJobTitle = data.currentJobTitle.trim();
  if (data.company?.trim()) mapped.company = data.company.trim();
  if (data.employmentType?.trim()) mapped.employmentType = data.employmentType.trim();

  const resolvedYears =
    data.yearsExperienceSource && data.yearsExperienceSource !== "unknown"
      ? {
          yearsExperience:
            data.yearsExperience ?? data.yearsOfExperience ?? null,
        }
      : resolveYearsOfExperience({
          employmentHistory: data.employmentHistory,
          professionalSummary: data.professionalSummary,
          cvText: data.professionalSummary,
        });

  if (resolvedYears.yearsExperience != null) {
    mapped.yearsOfExperience = resolvedYears.yearsExperience;
  }

  if (data.professionalSummary?.trim()) mapped.summary = data.professionalSummary.trim();

  if (data.skills.length > 0) {
    mapped.skills = normaliseSkills(data.skills);
  }

  if (
    data.source?.trim() &&
    CANDIDATE_SOURCES.includes(data.source.trim() as (typeof CANDIDATE_SOURCES)[number])
  ) {
    mapped.source = data.source.trim() as CandidateCreateInput["source"];
  }

  const notes = buildSupplementaryNotes(data);
  const noteSections = [data.yearsExperienceConflictWarning, notes].filter(Boolean);
  if (noteSections.length > 0) mapped.recruiterNotes = noteSections.join("\n\n");

  return mapped;
}

function isFieldEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export type CvFillMode = "empty-only" | "replace";

export function mergeCvAnalysisIntoForm(
  current: CandidateCreateInput,
  extracted: Partial<CandidateCreateInput>,
  mode: CvFillMode
): { values: Partial<CandidateCreateInput>; filledFields: string[] } {
  const values: Partial<CandidateCreateInput> = {};
  const filledFields: string[] = [];

  for (const [key, extractedValue] of Object.entries(extracted) as Array<
    [keyof CandidateCreateInput, CandidateCreateInput[keyof CandidateCreateInput]]
  >) {
    if (isFieldEmpty(extractedValue)) continue;

    const currentValue = current[key];

    if (key === "skills" && Array.isArray(extractedValue)) {
      if (mode === "empty-only" && !isFieldEmpty(currentValue)) continue;
      values.skills = extractedValue as string[];
      filledFields.push("skills");
      continue;
    }

    if (key === "recruiterNotes" && typeof extractedValue === "string") {
      if (mode === "empty-only" && !isFieldEmpty(currentValue)) {
        values.recruiterNotes = `${currentValue}\n\n${extractedValue}`;
      } else if (mode === "replace" || isFieldEmpty(currentValue)) {
        values.recruiterNotes = extractedValue;
      }
      if (!filledFields.includes("recruiterNotes")) filledFields.push("recruiterNotes");
      continue;
    }

    if (key === "yearsOfExperience" && typeof extractedValue === "number") {
      if (mode === "empty-only" && !isFieldEmpty(currentValue)) continue;
      values.yearsOfExperience = extractedValue;
      filledFields.push("yearsOfExperience");
      continue;
    }

    if (mode === "empty-only" && !isFieldEmpty(currentValue)) continue;

    (values as Record<string, unknown>)[key as string] = extractedValue;
    filledFields.push(key as string);
  }

  if (mode === "replace" && !filledFields.includes("yearsOfExperience")) {
    values.yearsOfExperience = undefined;
    filledFields.push("yearsOfExperience");
  }

  return { values, filledFields };
}

export function getConflictingFields(
  current: CandidateCreateInput,
  extracted: Partial<CandidateCreateInput>
): string[] {
  const conflicts: string[] = [];

  for (const [key, extractedValue] of Object.entries(extracted) as Array<
    [keyof CandidateCreateInput, CandidateCreateInput[keyof CandidateCreateInput]]
  >) {
    if (isFieldEmpty(extractedValue)) continue;
    const currentValue = current[key];
    if (isFieldEmpty(currentValue)) continue;

    if (key === "skills" && Array.isArray(extractedValue) && Array.isArray(currentValue)) {
      if (
        extractedValue.map((s) => s.toLowerCase()).join("|") !==
        currentValue.map((s) => s.toLowerCase()).join("|")
      ) {
        conflicts.push(FORM_FIELD_LABELS.skills ?? key);
      }
      continue;
    }

    if (String(currentValue).trim() !== String(extractedValue).trim()) {
      conflicts.push(FORM_FIELD_LABELS[key as string] ?? key);
    }
  }

  return conflicts;
}

export function getFieldLabel(field: string): string {
  return FORM_FIELD_LABELS[field] ?? field;
}

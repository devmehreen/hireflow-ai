import pdfParse from "pdf-parse";
import mammoth from "mammoth";

export interface ParsedCV {
  rawText: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  linkedIn?: string;
  summary?: string;
  skills: string[];
  languages: string[];
  certifications: string[];
  licences: string[];
  awards: string[];
  memberships: string[];
  employmentHistory: EmploymentEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  references: ReferenceEntry[];
}

export interface EmploymentEntry {
  company: string;
  title: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  description?: string;
  location?: string;
}

export interface EducationEntry {
  institution: string;
  degree?: string;
  field?: string;
  startDate?: string;
  endDate?: string;
  grade?: string;
}

export interface ProjectEntry {
  name: string;
  description?: string;
  technologies?: string[];
}

export interface ReferenceEntry {
  name?: string;
  title?: string;
  company?: string;
  contact?: string;
}

export async function parseDocument(
  buffer: Buffer,
  mimeType: string
): Promise<ParsedCV> {
  let rawText = "";

  if (mimeType === "application/pdf") {
    const pdfData = await pdfParse(buffer);
    rawText = pdfData.text;
  } else if (
    mimeType.includes("wordprocessingml") ||
    mimeType === "application/msword"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    rawText = result.value;
  } else {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }

  return extractStructuredData(rawText);
}

function extractStructuredData(text: string): ParsedCV {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  const emailMatch = text.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/
  );
  const linkedInMatch = text.match(
    /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i
  );

  const { firstName, lastName } = extractName(lines);
  const skills = extractSectionItems(text, [
    "skills",
    "key skills",
    "core competencies",
    "technical skills",
    "proficiencies",
  ]);
  const languages = extractSectionItems(text, [
    "languages",
    "language skills",
  ]);
  const certifications = extractSectionItems(text, [
    "certifications",
    "certificates",
    "professional certifications",
    "qualifications",
  ]);
  const licences = extractSectionItems(text, [
    "licences",
    "licenses",
    "driving licence",
    "professional licences",
  ]);
  const awards = extractSectionItems(text, ["awards", "honours", "honors"]);
  const memberships = extractSectionItems(text, [
    "memberships",
    "professional memberships",
    "associations",
  ]);

  return {
    rawText: text,
    firstName,
    lastName,
    email: emailMatch?.[0],
    phone: phoneMatch?.[0],
    linkedIn: linkedInMatch?.[0],
    summary: extractSummary(text),
    skills,
    languages,
    certifications,
    licences,
    awards,
    memberships,
    employmentHistory: extractEmploymentHistory(text),
    education: extractEducation(text),
    projects: extractProjects(text),
    references: [],
  };
}

function extractName(lines: string[]): { firstName?: string; lastName?: string } {
  if (lines.length === 0) return {};
  const firstLine = lines[0];
  if (firstLine.includes("@") || firstLine.includes("http")) {
    return {};
  }
  const parts = firstLine.split(/\s+/);
  if (parts.length >= 2) {
    return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
  }
  return { firstName: parts[0] };
}

function extractSummary(text: string): string | undefined {
  const summaryPatterns = [
    /(?:professional\s+)?summary[:\s]*([\s\S]*?)(?=\n(?:experience|employment|work|education|skills|$))/i,
    /(?:profile|objective|about)[:\s]*([\s\S]*?)(?=\n(?:experience|employment|work|education|skills|$))/i,
  ];
  for (const pattern of summaryPatterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return match[1].trim().slice(0, 1000);
    }
  }
  return undefined;
}

function extractSectionItems(text: string, sectionNames: string[]): string[] {
  const items: string[] = [];
  for (const name of sectionNames) {
    const regex = new RegExp(
      `${name}[:\\s]*\\n([\\s\\S]*?)(?=\\n[A-Z][a-zA-Z\\s]{2,30}:|$)`,
      "i"
    );
    const match = text.match(regex);
    if (match?.[1]) {
      const sectionText = match[1].trim();
      const parsed = sectionText
        .split(/[,•\n|]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 1 && s.length < 100);
      items.push(...parsed);
    }
  }
  return [...new Set(items)];
}

function extractEmploymentHistory(text: string): EmploymentEntry[] {
  const entries: EmploymentEntry[] = [];
  const expPattern =
    /(?:experience|employment|work\s+history)[:\s]*\n([\s\S]*?)(?=\n(?:education|skills|certifications|references|$))/i;
  const match = text.match(expPattern);
  if (!match?.[1]) return entries;

  const blocks = match[1].split(/\n(?=[A-Z])/);
  for (const block of blocks.slice(0, 10)) {
    const lines = block.trim().split("\n").filter(Boolean);
    if (lines.length === 0) continue;

    const dateMatch = lines[0].match(
      /(\d{4}|\w+\s+\d{4})\s*[-–—]\s*(\d{4}|\w+\s+\d{4}|present|current)/i
    );

    entries.push({
      company: lines.length > 1 ? lines[1] : lines[0],
      title: lines.length > 1 ? lines[0].replace(dateMatch?.[0] ?? "", "").trim() : "Unknown",
      startDate: dateMatch?.[1],
      endDate: dateMatch?.[2],
      current: /present|current/i.test(dateMatch?.[2] ?? ""),
      description: lines.slice(2).join(" ").slice(0, 500),
    });
  }

  return entries;
}

function extractEducation(text: string): EducationEntry[] {
  const entries: EducationEntry[] = [];
  const eduPattern =
    /education[:\s]*\n([\s\S]*?)(?=\n(?:experience|skills|certifications|references|$))/i;
  const match = text.match(eduPattern);
  if (!match?.[1]) return entries;

  const lines = match[1].trim().split("\n").filter(Boolean);
  for (let i = 0; i < lines.length; i += 2) {
    entries.push({
      institution: lines[i],
      degree: lines[i + 1],
    });
  }

  return entries.slice(0, 5);
}

function extractProjects(text: string): ProjectEntry[] {
  const entries: ProjectEntry[] = [];
  const projPattern =
    /projects[:\s]*\n([\s\S]*?)(?=\n(?:experience|education|skills|references|$))/i;
  const match = text.match(projPattern);
  if (!match?.[1]) return entries;

  const lines = match[1].trim().split("\n").filter(Boolean);
  for (const line of lines.slice(0, 5)) {
    entries.push({ name: line.split(/[–—-]/)[0].trim(), description: line });
  }

  return entries;
}

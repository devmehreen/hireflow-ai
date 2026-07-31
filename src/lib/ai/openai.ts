import OpenAI from "openai";
import { prisma } from "@/lib/db/prisma";
import type { ParsedCV } from "@/lib/documents/parser";
import type { Job } from "@prisma/client";

let openaiClient: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openaiClient;
}

export interface AIAnalysisResult {
  suitabilityScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  transferableSkills: string[];
  missingQualifications: string[];
  missingCertifications: string[];
  careerProgression: string;
  employmentGaps: string;
  salaryFit: string;
  experienceMatch: { score: number; explanation: string };
  skillsMatch: { score: number; explanation: string };
  interviewReadiness: number;
  recommendation: string;
  insights: string[];
}

export async function analyzeCandidate(
  candidate: ParsedCV & { firstName: string; lastName: string },
  job: Job,
  organisationId: string
): Promise<AIAnalysisResult> {
  const prompt = buildAnalysisPrompt(candidate, job);

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert recruitment analyst for HireFlow AI, an enterprise ATS used across ALL industries and professions — healthcare, retail, finance, construction, engineering, hospitality, education, government, manufacturing, logistics, aviation, legal, and every other field.

Analyse candidates objectively against job requirements. Never assume the role is in software/technology unless the job description explicitly indicates it.

Respond ONLY with valid JSON matching this schema:
{
  "suitabilityScore": number (0-100),
  "summary": string,
  "strengths": string[],
  "weaknesses": string[],
  "transferableSkills": string[],
  "missingQualifications": string[],
  "missingCertifications": string[],
  "careerProgression": string,
  "employmentGaps": string,
  "salaryFit": string,
  "experienceMatch": { "score": number, "explanation": string },
  "skillsMatch": { "score": number, "explanation": string },
  "interviewReadiness": number (0-100),
  "recommendation": string,
  "insights": string[]
}`,
      },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No AI response received");

  const tokens = response.usage?.total_tokens ?? 0;
  await trackApiUsage(organisationId, "candidate-analysis", tokens);

  return JSON.parse(content) as AIAnalysisResult;
}

export async function generateInterviewQuestions(
  candidate: ParsedCV,
  job: Job,
  organisationId: string
): Promise<{
  behavioural: string[];
  situational: string[];
  technical: string[];
  competency: string[];
  followUp: string[];
}> {
  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert interviewer for HireFlow AI. Generate interview questions tailored to the specific job and industry. Adapt question types based on the profession — technical questions only when relevant.

Respond ONLY with valid JSON:
{
  "behavioural": string[],
  "situational": string[],
  "technical": string[],
  "competency": string[],
  "followUp": string[]
}`,
      },
      {
        role: "user",
        content: `Job: ${job.title}\nIndustry: ${job.industry ?? "General"}\nDescription: ${job.description.slice(0, 2000)}\nRequired Skills: ${job.requiredSkills.join(", ")}\n\nCandidate: ${candidate.firstName} ${candidate.lastName}\nSkills: ${candidate.skills.join(", ")}\nExperience: ${JSON.stringify(candidate.employmentHistory.slice(0, 3))}`,
      },
    ],
    temperature: 0.5,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No AI response received");

  await trackApiUsage(
    organisationId,
    "interview-questions",
    response.usage?.total_tokens ?? 0
  );

  return JSON.parse(content);
}

export async function naturalLanguageSearch(
  query: string,
  candidates: Array<{
    id: string;
    firstName: string;
    lastName: string;
    skills: string[];
    certifications: string[];
    licences: string[];
    languages: string[];
    employmentHistory: unknown;
    education: unknown;
    summary: string | null;
  }>,
  organisationId: string
): Promise<Array<{ id: string; relevanceScore: number; reason: string }>> {
  const candidateSummaries = candidates.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`,
    skills: c.skills,
    certifications: c.certifications,
    licences: c.licences,
    languages: c.languages,
    summary: c.summary,
    experience: c.employmentHistory,
    education: c.education,
  }));

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a recruitment search engine for HireFlow AI. Match natural language queries to candidates across ANY profession. Return ranked results with relevance scores (0-100) and brief reasons.

Respond ONLY with valid JSON:
{ "results": [{ "id": string, "relevanceScore": number, "reason": string }] }`,
      },
      {
        role: "user",
        content: `Search query: "${query}"\n\nCandidates:\n${JSON.stringify(candidateSummaries.slice(0, 50))}`,
      },
    ],
    temperature: 0.2,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No AI response received");

  await trackApiUsage(
    organisationId,
    "natural-language-search",
    response.usage?.total_tokens ?? 0
  );

  const parsed = JSON.parse(content) as {
    results: Array<{ id: string; relevanceScore: number; reason: string }>;
  };
  return parsed.results.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

export async function compareCandidates(
  candidates: Array<{
    id: string;
    firstName: string;
    lastName: string;
    skills: string[];
    certifications: string[];
    summary: string | null;
    employmentHistory: unknown;
    education: unknown;
    aiScore?: number | null;
  }>,
  job: Job | null,
  organisationId: string
): Promise<{
  comparison: string;
  rankings: Array<{
    id: string;
    rank: number;
    score: number;
    strengths: string[];
    weaknesses: string[];
    recommendation: string;
  }>;
}> {
  const candidateProfiles = candidates.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`,
    skills: c.skills,
    certifications: c.certifications,
    summary: c.summary,
    experience: c.employmentHistory,
    education: c.education,
    aiScore: c.aiScore,
  }));

  const jobContext = job
    ? `Job: ${job.title}\nIndustry: ${job.industry ?? "General"}\nRequired Skills: ${job.requiredSkills.join(", ")}\nDescription: ${job.description.slice(0, 1500)}`
    : "No specific job context — compare candidates generally for hiring potential.";

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert recruitment analyst for HireFlow AI. Compare candidates objectively across any profession.

Respond ONLY with valid JSON:
{
  "comparison": string,
  "rankings": [{
    "id": string,
    "rank": number,
    "score": number (0-100),
    "strengths": string[],
    "weaknesses": string[],
    "recommendation": string
  }]
}`,
      },
      {
        role: "user",
        content: `${jobContext}\n\nCandidates:\n${JSON.stringify(candidateProfiles)}`,
      },
    ],
    temperature: 0.3,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No AI response received");

  await trackApiUsage(
    organisationId,
    "candidate-comparison",
    response.usage?.total_tokens ?? 0
  );

  return JSON.parse(content);
}

export async function generateEmail(
  type: string,
  context: Record<string, string>,
  organisationId: string
): Promise<{ subject: string; body: string }> {
  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `Generate professional recruitment emails. Respond ONLY with valid JSON: { "subject": string, "body": string }`,
      },
      {
        role: "user",
        content: `Email type: ${type}\nContext: ${JSON.stringify(context)}`,
      },
    ],
    temperature: 0.4,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No AI response received");

  await trackApiUsage(
    organisationId,
    "email-generation",
    response.usage?.total_tokens ?? 0
  );

  return JSON.parse(content);
}

function buildAnalysisPrompt(candidate: ParsedCV, job: Job): string {
  return `
JOB DETAILS:
Title: ${job.title}
Industry: ${job.industry ?? "Not specified"}
Department: ${job.department ?? "Not specified"}
Description: ${job.description.slice(0, 3000)}
Required Skills: ${job.requiredSkills.join(", ") || "None specified"}
Preferred Skills: ${job.preferredSkills.join(", ") || "None specified"}
Required Qualifications: ${job.requiredQualifications.join(", ") || "None specified"}
Preferred Qualifications: ${job.preferredQualifications.join(", ") || "None specified"}
Experience Required: ${job.experienceMin ?? 0}-${job.experienceMax ?? "any"} years
Salary Range: ${job.salaryMin ?? "N/A"} - ${job.salaryMax ?? "N/A"} ${job.salaryCurrency}
Work Arrangement: ${job.workArrangement}
Location: ${job.location ?? "Not specified"}

CANDIDATE PROFILE:
Name: ${candidate.firstName} ${candidate.lastName}
Email: ${candidate.email ?? "Not provided"}
Skills: ${candidate.skills.join(", ") || "None extracted"}
Languages: ${candidate.languages.join(", ") || "None extracted"}
Certifications: ${candidate.certifications.join(", ") || "None extracted"}
Licences: ${candidate.licences.join(", ") || "None extracted"}
Summary: ${candidate.summary ?? "Not provided"}
Employment History: ${JSON.stringify(candidate.employmentHistory.slice(0, 5))}
Education: ${JSON.stringify(candidate.education)}
`.trim();
}

export async function trackApiUsage(
  organisationId: string,
  endpoint: string,
  tokens: number
): Promise<void> {
  await prisma.apiUsage.create({
    data: {
      organisationId,
      endpoint,
      tokens,
      cost: tokens * 0.00001,
    },
  });
}

import type { Candidate } from "@prisma/client";
import { candidateFullName, formatLocation } from "@/features/candidates/types";

export function buildCandidateProfilePayload(candidate: Candidate): string {
  const location = formatLocation(candidate);

  return JSON.stringify(
    {
      fullName: candidateFullName(candidate),
      email: candidate.email,
      phone: candidate.phone,
      location: location || null,
      linkedIn: candidate.linkedIn,
      portfolio: candidate.portfolio,
      currentJobTitle: candidate.currentJobTitle,
      appliedRole: candidate.appliedRole,
      company: candidate.company,
      employmentType: candidate.employmentType,
      yearsOfExperience: candidate.yearsOfExperience,
      skills: candidate.skills,
      languages: candidate.languages,
      certifications: candidate.certifications,
      licences: candidate.licences,
      awards: candidate.awards,
      memberships: candidate.memberships,
      professionalSummary: candidate.summary,
      recruiterNotes: candidate.recruiterNotes,
      employmentHistory: candidate.employmentHistory,
      education: candidate.education,
      projects: candidate.projects,
    },
    null,
    2
  );
}

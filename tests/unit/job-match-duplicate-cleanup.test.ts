import { selectAnalysesToKeep } from "@/features/candidates/job-match-duplicate-cleanup";

describe("selectAnalysesToKeep", () => {
  const baseRow = {
    candidateId: "candidate-a",
    organisationId: "org-1",
    jobId: "job-1",
    recommendation: "good_match",
  };

  it("keeps the newest valid completed analysis", () => {
    const older = {
      ...baseRow,
      id: "older",
      matchScore: 95,
      createdAt: new Date("2026-07-01T10:00:00.000Z"),
      analysisJson: {
        matchScore: 95,
        recommendation: "strong_match",
        confidence: "high",
        summary: "Strong fit.",
        strengths: [],
        gaps: [],
        matchedSkills: [],
        missingSkills: [],
        experienceAssessment: "Good.",
        educationAssessment: "Good.",
        interviewFocus: [],
      },
    };
    const newer = {
      ...baseRow,
      id: "newer",
      matchScore: 82,
      createdAt: new Date("2026-08-01T10:00:00.000Z"),
      analysisJson: {
        matchScore: 82,
        recommendation: "good_match",
        confidence: "high",
        summary: "Good fit.",
        strengths: [],
        gaps: [],
        matchedSkills: [],
        missingSkills: [],
        experienceAssessment: "Good.",
        educationAssessment: "Good.",
        interviewFocus: [],
      },
    };

    const result = selectAnalysesToKeep([older, newer]);

    expect(result.keep.id).toBe("newer");
    expect(result.remove.map((row) => row.id)).toEqual(["older"]);
  });

  it("prefers a valid analysis over an invalid one even when older", () => {
    const invalidNewer = {
      ...baseRow,
      id: "invalid-newer",
      matchScore: 99,
      createdAt: new Date("2026-08-01T10:00:00.000Z"),
      analysisJson: { invalid: true },
    };
    const validOlder = {
      ...baseRow,
      id: "valid-older",
      matchScore: 70,
      createdAt: new Date("2026-07-01T10:00:00.000Z"),
      analysisJson: {
        matchScore: 70,
        recommendation: "good_match",
        confidence: "medium",
        summary: "Acceptable fit.",
        strengths: [],
        gaps: [],
        matchedSkills: [],
        missingSkills: [],
        experienceAssessment: "OK.",
        educationAssessment: "OK.",
        interviewFocus: [],
      },
    };

    const result = selectAnalysesToKeep([invalidNewer, validOlder]);

    expect(result.keep.id).toBe("valid-older");
    expect(result.remove.map((row) => row.id)).toEqual(["invalid-newer"]);
  });
});

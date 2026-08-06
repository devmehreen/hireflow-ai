import {
  allCandidatesHaveJobMatch,
  buildJobMatchRecommendationView,
  isComparisonCellDifferent,
} from "@/components/jobs/candidate-comparison-helpers";
import type { ComparisonCandidateProfile } from "@/features/comparisons/comparison-utils";

const candidateWithMatch = (
  overrides: Partial<ComparisonCandidateProfile> = {}
): ComparisonCandidateProfile => ({
  candidateId: "c-1",
  applicationId: "a-1",
  firstName: "James",
  lastName: "Smith",
  fullName: "James Smith",
  currentJobTitle: "ICU Nurse",
  location: "London, UK",
  yearsOfExperience: 6,
  stage: "INTERVIEW",
  appliedAt: "2026-07-01T10:00:00.000Z",
  source: "Referral",
  jobMatch: {
    analysisId: "analysis-1",
    matchScore: 88,
    recommendation: "strong_match",
    confidence: "high",
    matchedSkills: ["Critical care", "Ventilation"],
    missingSkills: [],
    strengths: ["Strong ICU background"],
    gaps: ["Limited ECMO exposure"],
    experienceAssessment: "Six years of relevant ICU experience.",
    educationAssessment: "Registered nursing qualification.",
    interviewFocus: ["Ventilation management"],
    summary:
      "Strong match for the role. Relevant ICU experience and required skills are clearly evidenced.",
  },
  ...overrides,
});

describe("candidate comparison helpers", () => {
  it("detects differing comparison cells", () => {
    expect(isComparisonCellDifferent(["London", "Manchester"], 0)).toBe(true);
    expect(isComparisonCellDifferent(["London", "London"], 0)).toBe(false);
  });

  it("builds recommendation view when all candidates have job-match data", () => {
    const candidates = [
      candidateWithMatch(),
      candidateWithMatch({
        candidateId: "c-2",
        fullName: "Emily Jones",
        firstName: "Emily",
        lastName: "Jones",
        jobMatch: {
          ...candidateWithMatch().jobMatch!,
          matchScore: 72,
          recommendation: "good_match",
          confidence: "medium",
        },
      }),
    ];

    expect(allCandidatesHaveJobMatch(candidates)).toBe(true);
    const recommendation = buildJobMatchRecommendationView(candidates, null);
    expect(recommendation?.recommendedCandidate.fullName).toBe("James Smith");
    expect(recommendation?.keyStrengths.length).toBeGreaterThan(0);
  });

  it("returns null recommendation when any candidate lacks analysis", () => {
    const candidates = [
      candidateWithMatch(),
      candidateWithMatch({ candidateId: "c-2", jobMatch: null }),
    ];

    expect(buildJobMatchRecommendationView(candidates, null)).toBeNull();
  });
});

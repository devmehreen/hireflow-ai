import {
  computeYearsFromEmploymentHistory,
  extractExplicitYearsFromText,
  formatCandidateExperience,
  resolveYearsOfExperience,
  validateYearsOfExperience,
} from "@/features/candidates/years-of-experience";
import {
  mapCvAnalysisToFormFields,
  mergeCvAnalysisIntoForm,
} from "@/features/candidates/cv-analysis-mapper";
import type { CandidateCreateInput } from "@/lib/validations";

describe("explicit experience extraction", () => {
  it.each([
    ["Healthcare Assistant with 3 years of professional experience", 3],
    ["Financial Analyst with 7+ years in finance", 7],
    ["Retail manager with over 5 years of management experience", 5],
    ["Marketing specialist with more than 4 years of industry experience", 4],
    ["Sales executive with eight years of commercial experience", 8],
    ["Registered Nurse with nearly 4 years of clinical experience", 3],
    ["Legal assistant with ten years of professional experience", 10],
  ])("extracts %i years from explicit wording", (text, expected) => {
    expect(extractExplicitYearsFromText(text)?.years).toBe(expected);
  });

  it("returns null when no explicit experience statement exists", () => {
    expect(
      extractExplicitYearsFromText(
        "Strong communicator with a track record of collaboration and teamwork."
      )
    ).toBeNull();
  });
});

describe("employment timeline calculation", () => {
  it("sums sequential roles without double-counting gaps", () => {
    expect(
      computeYearsFromEmploymentHistory([
        { startDate: "2014", endDate: "2016" },
        { startDate: "2019", endDate: "2022" },
      ])?.years
    ).toBe(5);
  });

  it("merges overlapping concurrent roles", () => {
    expect(
      computeYearsFromEmploymentHistory([
        { startDate: "2018", endDate: "2020" },
        { startDate: "2018", endDate: "2020" },
      ])?.years
    ).toBe(2);
  });

  it("handles Present as the current date", () => {
    const currentYear = new Date().getFullYear();
    expect(
      computeYearsFromEmploymentHistory([
        { startDate: String(currentYear - 3), current: true },
      ])?.years
    ).toBe(3);
  });
});

describe("resolveYearsOfExperience priority", () => {
  it("prefers explicit statements over employment timelines", () => {
    const resolved = resolveYearsOfExperience({
      professionalSummary:
        "Healthcare Assistant with 3 years of professional experience delivering measurable results.",
      employmentHistory: [
        { startDate: "2014", endDate: "2023", company: "A", title: "Role" },
      ],
    });

    expect(resolved.yearsExperience).toBe(3);
    expect(resolved.yearsExperienceSource).toBe("explicit_statement");
    expect(resolved.conflictWarning).toContain("Explicit statement");
  });

  it("uses employment dates when no explicit statement exists", () => {
    const resolved = resolveYearsOfExperience({
      professionalSummary: "Dedicated professional with strong communication skills.",
      employmentHistory: [
        { startDate: "2014", endDate: "2018" },
        { startDate: "2018", endDate: "2022" },
      ],
    });

    expect(resolved.yearsExperience).toBe(8);
    expect(resolved.yearsExperienceSource).toBe("employment_dates");
  });

  it("returns unknown when no reliable data exists", () => {
    expect(
      resolveYearsOfExperience({
        employmentHistory: [],
        professionalSummary: "Motivated team player.",
      })
    ).toEqual({
      yearsExperience: null,
      yearsExperienceSource: "unknown",
      yearsExperienceEvidence: null,
    });
  });

  it("never falls back to 5", () => {
    expect(
      resolveYearsOfExperience({
        employmentHistory: [],
        professionalSummary: "Motivated team player.",
      }).yearsExperience
    ).not.toBe(5);

    expect(validateYearsOfExperience(5)).toBe(5);
    expect(validateYearsOfExperience(null)).toBeNull();
  });
});

describe("education and certification exclusion", () => {
  it("ignores education duration wording", () => {
    expect(
      extractExplicitYearsFromText(
        "Education\nBSc Nursing — 3 year degree completed in 2019"
      )
    ).toBeNull();
  });
});

describe("form mapping behaviour", () => {
  it("maps validated extracted years into the candidate form", () => {
    const mapped = mapCvAnalysisToFormFields({
      fullName: "Candidate",
      email: "candidate@example.com",
      phone: null,
      location: null,
      currentJobTitle: "Healthcare Assistant",
      company: null,
      appliedRole: null,
      employmentType: null,
      salaryExpectation: null,
      yearsOfExperience: 9,
      yearsExperience: 3,
      yearsExperienceSource: "explicit_statement",
      yearsExperienceEvidence: "3 years of professional experience",
      source: null,
      skills: [],
      professionalSummary:
        "Healthcare Assistant with 3 years of professional experience delivering measurable results.",
      education: [],
      employmentHistory: [
        { startDate: "2014", endDate: "2016", company: "A", title: "Role" },
        { startDate: "2019", endDate: "2022", company: "B", title: "Role" },
      ],
      certifications: [],
      projects: [],
      languages: [],
    });

    expect(mapped.yearsOfExperience).toBe(3);
  });

  it("does not retain the previous candidate value when replace mode clears experience", () => {
    const current = {
      fullName: "First",
      email: "first@example.com",
      currentStage: "APPLIED",
      skills: [],
      yearsOfExperience: 9,
    } satisfies CandidateCreateInput;

    const { values } = mergeCvAnalysisIntoForm(
      current,
      {
        fullName: "Second",
        email: "second@example.com",
        skills: [],
      },
      "replace"
    );

    expect(values.yearsOfExperience).toBeUndefined();
  });

  it("preserves recruiter-entered experience in empty-only mode", () => {
    const current = {
      fullName: "Candidate",
      email: "candidate@example.com",
      currentStage: "APPLIED",
      skills: [],
      yearsOfExperience: 6,
    } satisfies CandidateCreateInput;

    const { values } = mergeCvAnalysisIntoForm(
      current,
      { yearsOfExperience: 3 },
      "empty-only"
    );

    expect(values.yearsOfExperience).toBeUndefined();
  });
});

describe("formatCandidateExperience", () => {
  it("shows unavailable text when extraction returns null", () => {
    expect(formatCandidateExperience(null)).toBe("Experience unavailable");
  });
});

describe("cross-profession examples", () => {
  it.each([
    ["Technology", "Software engineer with 7 years of professional experience", 7],
    ["Healthcare", "Registered nurse with 6 years of clinical experience", 6],
    ["Finance", "Financial analyst with 5 years of commercial experience", 5],
    ["Marketing", "Marketing manager with 8 years of industry experience", 8],
    ["Sales", "Account executive with 4 years of sales experience", 4],
    ["Retail", "Store supervisor with 2 years of retail management experience", 2],
  ])("supports %s CVs", (_label, text, expected) => {
    expect(extractExplicitYearsFromText(text)?.years).toBe(expected);
  });
});

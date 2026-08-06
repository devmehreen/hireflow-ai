import {
  formatDateForInput,
  formValuesToJobPayload,
  JOB_FORM_CREATE_DEFAULTS,
  jobToFormValues,
  parseDateInputToIso,
  type JobRecordForForm,
} from "@/features/jobs/job-form-values";

const storedJob: JobRecordForForm = {
  title: "Senior Software Engineer",
  description:
    "Lead backend development for our hiring platform with TypeScript and PostgreSQL.",
  department: "Engineering",
  industry: "Technology",
  employmentType: "FULL_TIME",
  workArrangement: "HYBRID",
  location: "London",
  country: "GB",
  salaryMin: 60000,
  salaryMax: 85000,
  salaryCurrency: "GBP",
  requiredQualifications: ["BSc Computer Science"],
  preferredQualifications: ["MSc Software Engineering"],
  requiredSkills: ["TypeScript", "Node.js", "PostgreSQL"],
  preferredSkills: ["AWS", "GraphQL"],
  experienceMin: 5,
  experienceMax: 10,
  benefits: ["Private healthcare", "Pension", "Remote allowance"],
  closingDate: new Date("2026-09-15T12:00:00.000Z"),
  headcount: 2,
};

describe("jobToFormValues", () => {
  it("prefills description and salary range", () => {
    const values = jobToFormValues(storedJob);

    expect(values.description).toBe(storedJob.description);
    expect(values.salaryMin).toBe(60000);
    expect(values.salaryMax).toBe(85000);
  });

  it("prefills required and preferred skills as arrays", () => {
    const values = jobToFormValues(storedJob);

    expect(values.requiredSkills).toEqual([
      "TypeScript",
      "Node.js",
      "PostgreSQL",
    ]);
    expect(values.preferredSkills).toEqual(["AWS", "GraphQL"]);
  });

  it("prefills benefits and experience limits", () => {
    const values = jobToFormValues(storedJob);

    expect(values.benefits).toEqual([
      "Private healthcare",
      "Pension",
      "Remote allowance",
    ]);
    expect(values.experienceMin).toBe(5);
    expect(values.experienceMax).toBe(10);
  });

  it("prefills expected hire date without day shift", () => {
    const values = jobToFormValues(storedJob);

    expect(formatDateForInput(values.closingDate)).toBe("2026-09-15");
  });

  it("leaves nullable fields empty instead of using create defaults", () => {
    const values = jobToFormValues({
      ...storedJob,
      department: null,
      industry: null,
      location: null,
      country: null,
      salaryMin: null,
      salaryMax: null,
      experienceMin: null,
      experienceMax: null,
      closingDate: null,
    });

    expect(values.department).toBe("");
    expect(values.industry).toBe("");
    expect(values.location).toBe("");
    expect(values.country).toBe("");
    expect(values.salaryMin).toBeUndefined();
    expect(values.salaryMax).toBeUndefined();
    expect(values.experienceMin).toBeUndefined();
    expect(values.experienceMax).toBeUndefined();
    expect(values.closingDate).toBeUndefined();
  });
});

describe("parseDateInputToIso", () => {
  it("stores a local calendar date without off-by-one shift", () => {
    const iso = parseDateInputToIso("2026-09-15");

    expect(formatDateForInput(iso)).toBe("2026-09-15");
  });

  it("clears the expected hire date when the input is empty", () => {
    const payload = formValuesToJobPayload(
      {
        ...JOB_FORM_CREATE_DEFAULTS,
        title: "Senior Software Engineer",
        description: "A long enough description for validation in this test case.",
      },
      ""
    );

    expect(payload.closingDate).toBeNull();
  });
});

describe("edit payload preservation", () => {
  it("changing only the title keeps the stored description and requirements", () => {
    const values = jobToFormValues(storedJob);
    const updated = {
      ...values,
      title: "Staff Software Engineer",
    };

    expect(updated.description).toBe(storedJob.description);
    expect(updated.requiredSkills).toEqual(storedJob.requiredSkills);
    expect(updated.salaryMin).toBe(60000);
    expect(updated.salaryMax).toBe(85000);
  });

  it("changing only salary keeps description and requirements", () => {
    const values = jobToFormValues(storedJob);
    const updated = {
      ...values,
      salaryMin: 65000,
      salaryMax: 90000,
    };

    expect(updated.description).toBe(storedJob.description);
    expect(updated.requiredSkills).toEqual(storedJob.requiredSkills);
    expect(updated.benefits).toEqual(storedJob.benefits);
  });
});

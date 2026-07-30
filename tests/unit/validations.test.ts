import { jobSchema, signUpSchema, loginSchema } from "@/lib/validations";

describe("signUpSchema", () => {
  const validInput = {
    fullName: "Sarah Chen",
    email: "sarah@company.com",
    password: "SecurePass123",
    confirmPassword: "SecurePass123",
  };

  it("accepts valid sign up data", () => {
    const result = signUpSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      confirmPassword: "DifferentPass123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects passwords shorter than 8 characters", () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      password: "weak",
      confirmPassword: "weak",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing full name", () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      fullName: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("accepts valid login data", () => {
    const result = loginSchema.safeParse({
      email: "sarah@company.com",
      password: "SecurePass123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "SecurePass123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({
      email: "sarah@company.com",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("jobSchema", () => {
  it("accepts valid job data", () => {
    const result = jobSchema.safeParse({
      title: "Registered Nurse - ICU",
      description: "We are seeking an experienced Registered Nurse to join our ICU team with excellent patient care skills.",
      employmentType: "FULL_TIME",
      workArrangement: "ON_SITE",
      requiredSkills: ["Patient Assessment"],
      requiredQualifications: ["NMC Registration"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects short descriptions", () => {
    const result = jobSchema.safeParse({
      title: "Nurse",
      description: "Too short",
      employmentType: "FULL_TIME",
      workArrangement: "ON_SITE",
    });
    expect(result.success).toBe(false);
  });
});

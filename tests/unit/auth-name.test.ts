import { splitFullName, organisationNameFromUser } from "@/lib/auth/name";

describe("splitFullName", () => {
  it("splits first and last name", () => {
    expect(splitFullName("Sarah Chen")).toEqual({
      firstName: "Sarah",
      lastName: "Chen",
    });
  });

  it("handles single names", () => {
    expect(splitFullName("Madonna")).toEqual({
      firstName: "Madonna",
      lastName: "Madonna",
    });
  });

  it("handles multiple middle names", () => {
    expect(splitFullName("Mary Jane Watson")).toEqual({
      firstName: "Mary",
      lastName: "Jane Watson",
    });
  });
});

describe("organisationNameFromUser", () => {
  it("derives workspace name from full name", () => {
    expect(organisationNameFromUser("Sarah Chen", "sarah@example.com")).toBe(
      "Sarah's Workspace"
    );
  });

  it("falls back to email local part", () => {
    expect(organisationNameFromUser("", "sarah@example.com")).toBe(
      "sarah's Workspace"
    );
  });
});

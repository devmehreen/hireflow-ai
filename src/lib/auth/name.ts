export function splitFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const trimmed = fullName.trim().replace(/\s+/g, " ");
  const parts = trimmed.split(" ");

  if (parts.length === 0 || parts[0] === "") {
    return { firstName: "", lastName: "" };
  }

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: parts[0] };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export function organisationNameFromUser(
  fullName: string,
  email: string
): string {
  const trimmed = fullName.trim();
  if (trimmed) {
    const { firstName } = splitFullName(trimmed);
    return `${firstName}'s Workspace`;
  }

  const localPart = email.split("@")[0] ?? "workspace";
  return `${localPart}'s Workspace`;
}

import type { CandidateCreateInput } from "@/lib/validations";



/** Build multipart form data for candidate create/update requests. */

export function buildCandidateFormData(

  data: CandidateCreateInput,

  cvFile?: File

): FormData {

  const formData = new FormData();



  for (const [key, value] of Object.entries(data)) {

    if (value === undefined || value === null) continue;

    if (key === "skills" && Array.isArray(value)) {

      formData.append("skills", value.join(","));

    } else {

      formData.append(key, String(value));

    }

  }



  if (cvFile) {

    formData.append("file", cvFile);

  }



  return formData;

}



/** Parse candidate fields from a multipart form submission. */

export function parseCandidateFormData(formData: FormData): Record<string, unknown> {

  const skillsRaw = formData.get("skills");

  const yearsRaw = formData.get("yearsOfExperience");

  const jobIdRaw = formData.get("jobId");



  return {

    fullName: String(formData.get("fullName") ?? ""),

    email: String(formData.get("email") ?? ""),

    jobId: jobIdRaw ? String(jobIdRaw) : undefined,

    currentStage: String(formData.get("currentStage") ?? "APPLIED"),

    phone: formData.get("phone") ? String(formData.get("phone")) : undefined,

    location: formData.get("location") ? String(formData.get("location")) : undefined,

    currentJobTitle: formData.get("currentJobTitle")

      ? String(formData.get("currentJobTitle"))

      : undefined,

    company: formData.get("company") ? String(formData.get("company")) : undefined,

    employmentType: formData.get("employmentType")

      ? String(formData.get("employmentType"))

      : undefined,

    salaryExpectation: formData.get("salaryExpectation")

      ? String(formData.get("salaryExpectation"))

      : undefined,

    yearsOfExperience:

      yearsRaw && String(yearsRaw) !== ""

        ? Number(yearsRaw)

        : undefined,

    source: formData.get("source") ? String(formData.get("source")) : undefined,

    skills:

      typeof skillsRaw === "string" && skillsRaw.length > 0

        ? skillsRaw

            .split(",")

            .map((s) => s.trim())

            .filter(Boolean)

        : [],

    summary: formData.get("summary") ? String(formData.get("summary")) : undefined,

    recruiterNotes: formData.get("recruiterNotes")

      ? String(formData.get("recruiterNotes"))

      : undefined,

  };

}


export const ALLOWED_CV_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
] as const;

export const MAX_CV_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export function validateCvFile(file: {
  size: number;
  type: string;
  name: string;
}): { valid: boolean; error?: string } {
  if (file.size > MAX_CV_FILE_SIZE) {
    return { valid: false, error: "File size exceeds 10MB limit" };
  }
  if (!ALLOWED_CV_MIME_TYPES.includes(file.type as (typeof ALLOWED_CV_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: "Only PDF, DOC, and DOCX files are allowed",
    };
  }
  return { valid: true };
}

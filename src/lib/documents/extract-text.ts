import pdfParse from "pdf-parse";
import mammoth from "mammoth";

export class DocumentExtractError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "DocumentExtractError";
  }
}

export async function extractDocumentText(
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  if (buffer.length === 0) {
    throw new DocumentExtractError(
      "EMPTY_FILE",
      "The uploaded file is empty."
    );
  }

  let rawText = "";

  try {
    if (mimeType === "application/pdf") {
      const pdfData = await pdfParse(buffer);
      rawText = pdfData.text;
    } else if (
      mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
    } else if (mimeType === "application/msword") {
      // Legacy .doc — mammoth support is limited; fail gracefully if empty.
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
      if (!rawText.trim()) {
        throw new DocumentExtractError(
          "DOC_PARSE_UNSUPPORTED",
          "We could not read this legacy .doc file. Please convert it to PDF or DOCX and try again."
        );
      }
    } else {
      throw new DocumentExtractError(
        "UNSUPPORTED_FILE_TYPE",
        "Only PDF, DOC, and DOCX files are supported."
      );
    }
  } catch (error) {
    if (error instanceof DocumentExtractError) throw error;
    throw new DocumentExtractError(
      "CV_PARSE_FAILED",
      "We could not read this CV. Please try another file."
    );
  }

  if (!rawText.replace(/\s+/g, " ").trim() || rawText.replace(/\s+/g, " ").trim().length < 20) {
    throw new DocumentExtractError(
      "CV_EMPTY_TEXT",
      "No readable text could be extracted from this CV."
    );
  }

  return rawText;
}

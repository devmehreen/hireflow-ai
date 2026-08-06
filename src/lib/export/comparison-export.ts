import { jsPDF } from "jspdf";
import {
  buildComparisonFieldRows,
  type ComparisonCandidateProfile,
} from "@/features/comparisons/comparison-utils";
import type { CandidateComparisonResult } from "@/lib/validations/candidate-comparison";
import { formatDate, pipelineStageLabel } from "@/lib/utils";

const RECOMMENDATION_LABELS: Record<string, string> = {
  strong_match: "Strong match",
  good_match: "Good match",
  partial_match: "Moderate match",
  weak_match: "Weak match",
};

function serializeCellValue(
  key: string,
  value: string | string[] | null
): string {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) return value.join("; ") || "—";
  if (key === "stage") return pipelineStageLabel(value);
  if (key === "appliedAt") return formatDate(value);
  if (key === "recommendation") {
    return RECOMMENDATION_LABELS[value] ?? value;
  }
  return value;
}

function downloadBlob(content: Blob, filename: string) {
  const url = URL.createObjectURL(content);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function slugifyFilename(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function exportComparisonCsv(input: {
  jobTitle: string;
  candidates: ComparisonCandidateProfile[];
}) {
  const rows = buildComparisonFieldRows(input.candidates);
  const header = [
    "Field",
    ...input.candidates.map((candidate) => candidate.fullName),
  ];

  const lines = [
    header.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
    ...rows.map((row) =>
      [
        row.label,
        ...row.values.map((value) =>
          serializeCellValue(row.key, value)
        ),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];

  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });

  downloadBlob(
    blob,
    `candidate-comparison-${slugifyFilename(input.jobTitle)}.csv`
  );
}

export function exportComparisonPdf(input: {
  jobTitle: string;
  candidates: ComparisonCandidateProfile[];
  aiComparison?: CandidateComparisonResult | null;
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 16;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Candidate Comparison", margin, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(input.jobTitle, margin, y);
  y += 6;
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(
    `${input.candidates.length} candidates · Generated ${formatDate(new Date())}`,
    margin,
    y
  );
  doc.setTextColor(0);
  y += 10;

  for (const candidate of input.candidates) {
    if (y > 270) {
      doc.addPage();
      y = margin;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(candidate.fullName, margin, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const meta = [
      candidate.currentJobTitle ?? "No current title",
      candidate.location ?? "Location not listed",
      `Applied ${formatDate(candidate.appliedAt)}`,
      candidate.jobMatch
        ? `Match ${candidate.jobMatch.matchScore}% · ${RECOMMENDATION_LABELS[candidate.jobMatch.recommendation] ?? candidate.jobMatch.recommendation}`
        : "Not analysed",
    ];
    for (const line of meta) {
      doc.text(line, margin, y);
      y += 4.5;
    }
    y += 3;
  }

  const rows = buildComparisonFieldRows(input.candidates);
  if (y > 250) {
    doc.addPage();
    y = margin;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Comparison details", margin, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  for (const row of rows) {
    if (y > 280) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.text(row.label, margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    row.values.forEach((value, index) => {
      const text = `${input.candidates[index].fullName}: ${serializeCellValue(row.key, value)}`;
      const wrapped = doc.splitTextToSize(text, 180);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4;
    });
    y += 2;
  }

  if (input.aiComparison) {
    if (y > 250) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.text("AI comparison summary", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    const summary = doc.splitTextToSize(input.aiComparison.recommendation, 180);
    doc.text(summary, margin, y);
  }

  doc.save(`candidate-comparison-${slugifyFilename(input.jobTitle)}.pdf`);
}

export function hasComparisonExportData(
  candidates: ComparisonCandidateProfile[]
): boolean {
  return candidates.length >= 2;
}

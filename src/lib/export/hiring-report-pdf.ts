import { jsPDF } from "jspdf";
import type { JobMatchAnalysisRecord } from "@/features/candidates/client";
import type { JobMatchInterviewQuestions } from "@/lib/validations/job-match";

interface HiringReportInput {
  candidateId: string;
  candidateName: string;
  candidateEmail?: string | null;
  candidateRole?: string | null;
  companyName?: string;
  record: JobMatchAnalysisRecord;
  interviewQuestions?: JobMatchInterviewQuestions | null;
}

const MARGIN = 20;
const CONTENT_WIDTH = 170;
const HEADER_Y = 14;
const BODY_START_Y = 38;
const FOOTER_Y = 287;

const COLORS = {
  primary: [37, 99, 235] as [number, number, number],
  slate900: [15, 23, 42] as [number, number, number],
  slate600: [71, 85, 105] as [number, number, number],
  slate400: [148, 163, 184] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function drawBrandLogo(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(...COLORS.primary);
  doc.roundedRect(x, y - 6, 14, 14, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("HF", x + 3.2, y + 2.5);
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(13);
  doc.text("HireFlow AI", x + 18, y + 1);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Hiring Assessment Report", x + 18, y + 6);
}

function drawPageHeader(doc: jsPDF) {
  doc.setFillColor(...COLORS.slate900);
  doc.rect(0, 0, 210, 24, "F");
  drawBrandLogo(doc, MARGIN, HEADER_Y);
}

function drawPageFooter(
  doc: jsPDF,
  pageNum: number,
  totalPages: number,
  candidateId: string,
  generatedAt: string
) {
  doc.setDrawColor(...COLORS.slate100);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, FOOTER_Y - 6, 210 - MARGIN, FOOTER_Y - 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate400);
  doc.text(`Candidate ID: ${candidateId}`, MARGIN, FOOTER_Y);
  doc.text(`Generated: ${generatedAt}`, MARGIN, FOOTER_Y + 4);
  doc.text(`Page ${pageNum} of ${totalPages}`, 210 - MARGIN, FOOTER_Y, { align: "right" });
  doc.text(
    "AI-generated assessment — review before making hiring decisions.",
    210 - MARGIN,
    FOOTER_Y + 4,
    { align: "right" }
  );
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > FOOTER_Y - 12) {
    doc.addPage();
    return BODY_START_Y;
  }
  return y;
}

function drawSectionTitle(doc: jsPDF, y: number, title: string): number {
  y = ensureSpace(doc, y, 14);
  doc.setFillColor(...COLORS.slate100);
  doc.roundedRect(MARGIN, y - 4, CONTENT_WIDTH, 10, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.slate900);
  doc.text(title.toUpperCase(), MARGIN + 4, y + 2.5);
  return y + 12;
}

function drawParagraph(doc: jsPDF, y: number, text: string, indent = 0): number {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.slate600);
  const lines = doc.splitTextToSize(text, CONTENT_WIDTH - indent);
  y = ensureSpace(doc, y, lines.length * 5 + 2);
  doc.text(lines, MARGIN + indent, y);
  return y + lines.length * 5 + 4;
}

function drawBulletList(doc: jsPDF, y: number, items: string[]): number {
  for (const item of items) {
    y = ensureSpace(doc, y, 8);
    doc.setFillColor(...COLORS.primary);
    doc.circle(MARGIN + 2, y - 1.2, 0.8, "F");
    const lines = doc.splitTextToSize(item, CONTENT_WIDTH - 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.slate600);
    doc.text(lines, MARGIN + 6, y);
    y += lines.length * 5 + 2;
  }
  return y + 2;
}

function drawCoverBlock(
  doc: jsPDF,
  candidateName: string,
  input: HiringReportInput,
  generatedAt: string
): number {
  let y = BODY_START_Y + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...COLORS.slate900);
  doc.text(candidateName, MARGIN, y);
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.slate600);

  const meta: string[] = [];
  if (input.candidateRole) meta.push(`Applied role: ${input.candidateRole}`);
  if (input.candidateEmail) meta.push(`Email: ${input.candidateEmail}`);
  meta.push(`Candidate ID: ${input.candidateId}`);
  meta.push(`Report date: ${generatedAt}`);

  for (const line of meta) {
    doc.text(line, MARGIN, y);
    y += 6;
  }

  y += 6;
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, MARGIN + 40, y);
  return y + 10;
}

export function exportHiringReportPdf(input: HiringReportInput) {
  const { record, candidateName, interviewQuestions } = input;
  const analysis = record.analysis;
  const doc = new jsPDF();
  const generatedAt = formatTimestamp(new Date());

  drawPageHeader(doc);
  let y = drawCoverBlock(doc, candidateName, input, generatedAt);

  y = drawSectionTitle(doc, y, "Match score");
  y = drawParagraph(
    doc,
    y,
    `${record.matchScore}% — ${record.recommendation.replace(/_/g, " ")}`
  );
  y = drawParagraph(doc, y, analysis.summary);

  if (analysis.scoreBreakdown) {
    const b = analysis.scoreBreakdown;
    y = drawSectionTitle(doc, y, "Score breakdown");
    const rows: Array<[string, number, number]> = [
      ["Skills", b.skills.score, b.skills.max],
      ["Experience", b.experience.score, b.experience.max],
      ["Education", b.education.score, b.education.max],
      ["Nice-to-have", b.niceToHave.score, b.niceToHave.max],
      ["Overall", b.overall.score, b.overall.max],
    ];
    for (const [label, score, max] of rows) {
      const pct = max > 0 ? Math.round((score / max) * 100) : 0;
      y = ensureSpace(doc, y, 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.slate600);
      doc.text(String(label), MARGIN, y);
      doc.text(`${score} / ${max} (${pct}%)`, 210 - MARGIN, y, { align: "right" });
      y += 3;
      doc.setFillColor(...COLORS.slate100);
      doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 2.5, 1, 1, "F");
      doc.setFillColor(...COLORS.primary);
      doc.roundedRect(MARGIN, y, (CONTENT_WIDTH * pct) / 100, 2.5, 1, 1, "F");
      y += 8;
    }
    y += 2;
  }

  y = drawSectionTitle(doc, y, "Strengths");
  y = drawBulletList(
    doc,
    y,
    analysis.strengths.length ? analysis.strengths : ["None listed"]
  );

  y = drawSectionTitle(doc, y, "Gaps");
  y = drawBulletList(doc, y, analysis.gaps.length ? analysis.gaps : ["None listed"]);

  y = drawSectionTitle(doc, y, "Matched skills");
  y = drawParagraph(
    doc,
    y,
    analysis.matchedSkills.length ? analysis.matchedSkills.join(" · ") : "None"
  );

  y = drawSectionTitle(doc, y, "Missing skills");
  y = drawParagraph(
    doc,
    y,
    analysis.missingSkills.length ? analysis.missingSkills.join(" · ") : "None"
  );

  y = drawSectionTitle(doc, y, "Experience assessment");
  y = drawParagraph(doc, y, analysis.experienceAssessment);

  y = drawSectionTitle(doc, y, "Education assessment");
  y = drawParagraph(doc, y, analysis.educationAssessment);

  y = drawSectionTitle(doc, y, "Interview focus");
  y = drawBulletList(
    doc,
    y,
    analysis.interviewFocus.length ? analysis.interviewFocus : ["None"]
  );

  if (interviewQuestions) {
    y = drawSectionTitle(doc, y, "Technical interview questions");
    interviewQuestions.technical.forEach((q, i) => {
      y = drawParagraph(doc, y, `${i + 1}. ${q.question}`);
      y = drawParagraph(doc, y, `Strong answer: ${q.strongAnswer}`, 4);
      if (q.redFlags.length) {
        y = drawParagraph(doc, y, `Red flags: ${q.redFlags.join("; ")}`, 4);
      }
    });

    y = drawSectionTitle(doc, y, "Behavioural interview questions");
    interviewQuestions.behavioural.forEach((q, i) => {
      y = drawParagraph(doc, y, `${i + 1}. ${q.question}`);
      y = drawParagraph(doc, y, `Strong answer: ${q.strongAnswer}`, 4);
      if (q.redFlags.length) {
        y = drawParagraph(doc, y, `Red flags: ${q.redFlags.join("; ")}`, 4);
      }
    });

    if (interviewQuestions.followUp.length) {
      y = drawSectionTitle(doc, y, "Follow-up prompts");
      y = drawBulletList(doc, y, interviewQuestions.followUp);
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (i > 1) drawPageHeader(doc);
    drawPageFooter(doc, i, totalPages, input.candidateId, generatedAt);
  }

  const safeName = candidateName.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  const safeDate = generatedAt.replace(/[^\w-]/g, "-").slice(0, 20);
  doc.save(`hiring-report-${safeName}-${safeDate}.pdf`);
}

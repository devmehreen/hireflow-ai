import type { CSSProperties } from "react";

export type StageColourToken = {
  text: string;
  border: string;
  background: string;
  columnBorder: string;
  columnBackground: string;
};

const STAGE_COLOUR_TOKENS: Record<string, StageColourToken> = {
  APPLIED: {
    text: "#3B82F6",
    border: "rgba(59, 130, 246, 0.28)",
    background: "rgba(59, 130, 246, 0.12)",
    columnBorder: "rgba(59, 130, 246, 0.28)",
    columnBackground: "rgba(59, 130, 246, 0.06)",
  },
  SCREENING: {
    text: "#8B5CF6",
    border: "rgba(139, 92, 246, 0.28)",
    background: "rgba(139, 92, 246, 0.12)",
    columnBorder: "rgba(139, 92, 246, 0.28)",
    columnBackground: "rgba(139, 92, 246, 0.06)",
  },
  SHORTLISTED: {
    text: "#8B5CF6",
    border: "rgba(139, 92, 246, 0.24)",
    background: "rgba(139, 92, 246, 0.1)",
    columnBorder: "rgba(139, 92, 246, 0.24)",
    columnBackground: "rgba(139, 92, 246, 0.05)",
  },
  INTERVIEW: {
    text: "#F59E0B",
    border: "rgba(245, 158, 11, 0.3)",
    background: "rgba(245, 158, 11, 0.12)",
    columnBorder: "rgba(245, 158, 11, 0.3)",
    columnBackground: "rgba(245, 158, 11, 0.06)",
  },
  ASSESSMENT: {
    text: "#F97316",
    border: "rgba(249, 115, 22, 0.28)",
    background: "rgba(249, 115, 22, 0.12)",
    columnBorder: "rgba(249, 115, 22, 0.28)",
    columnBackground: "rgba(249, 115, 22, 0.06)",
  },
  FINAL_INTERVIEW: {
    text: "#06B6D4",
    border: "rgba(6, 182, 212, 0.28)",
    background: "rgba(6, 182, 212, 0.12)",
    columnBorder: "rgba(6, 182, 212, 0.28)",
    columnBackground: "rgba(6, 182, 212, 0.06)",
  },
  REFERENCE_CHECK: {
    text: "#06B6D4",
    border: "rgba(6, 182, 212, 0.28)",
    background: "rgba(6, 182, 212, 0.12)",
    columnBorder: "rgba(6, 182, 212, 0.28)",
    columnBackground: "rgba(6, 182, 212, 0.06)",
  },
  OFFER: {
    text: "#22C55E",
    border: "rgba(34, 197, 94, 0.28)",
    background: "rgba(34, 197, 94, 0.12)",
    columnBorder: "rgba(34, 197, 94, 0.28)",
    columnBackground: "rgba(34, 197, 94, 0.06)",
  },
  HIRED: {
    text: "#15803D",
    border: "rgba(21, 128, 61, 0.28)",
    background: "rgba(21, 128, 61, 0.12)",
    columnBorder: "rgba(21, 128, 61, 0.28)",
    columnBackground: "rgba(21, 128, 61, 0.06)",
  },
  REJECTED: {
    text: "#EF4444",
    border: "rgba(239, 68, 68, 0.28)",
    background: "rgba(239, 68, 68, 0.12)",
    columnBorder: "rgba(239, 68, 68, 0.28)",
    columnBackground: "rgba(239, 68, 68, 0.06)",
  },
  WITHDRAWN: {
    text: "#94A3B8",
    border: "rgba(148, 163, 184, 0.28)",
    background: "rgba(148, 163, 184, 0.12)",
    columnBorder: "rgba(148, 163, 184, 0.28)",
    columnBackground: "rgba(148, 163, 184, 0.06)",
  },
  ARCHIVED: {
    text: "#64748B",
    border: "rgba(100, 116, 139, 0.24)",
    background: "rgba(100, 116, 139, 0.1)",
    columnBorder: "rgba(100, 116, 139, 0.24)",
    columnBackground: "rgba(100, 116, 139, 0.05)",
  },
};

const DEFAULT_STAGE_COLOUR: StageColourToken = STAGE_COLOUR_TOKENS.APPLIED;

export function normalizeStageKey(stage: string): string {
  return stage.trim().toUpperCase().replace(/\s+/g, "_");
}

export function getStageColourToken(stage: string): StageColourToken {
  return STAGE_COLOUR_TOKENS[normalizeStageKey(stage)] ?? DEFAULT_STAGE_COLOUR;
}

export function getStageBadgeClassName(stage: string): string {
  void stage;
  return "border font-normal";
}

export function getStageBadgeStyle(stage: string): CSSProperties {
  const token = getStageColourToken(stage);
  return {
    color: token.text,
    backgroundColor: token.background,
    borderColor: token.border,
  };
}

export function getStageColumnClassName(stage: string): string {
  void stage;
  return "border transition-colors";
}

export function getStageColumnStyle(stage: string): CSSProperties {
  const token = getStageColourToken(stage);
  return {
    borderColor: token.columnBorder,
    backgroundColor: token.columnBackground,
  };
}

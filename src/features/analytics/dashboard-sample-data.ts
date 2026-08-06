import type { AIRecommendation } from "@/components/dashboard/ai-recommendations";
import type { HiringProgressPoint } from "@/components/dashboard/hiring-progress-chart";
import type { ScoreBucket } from "@/components/dashboard/ai-score-distribution";

export const SAMPLE_AI_RECOMMENDATIONS: AIRecommendation[] = [
  {
    id: "sample-1",
    candidateName: "Sarah Mitchell",
    role: "Senior Nurse Practitioner",
    score: 94,
    reason: "Strong clinical credentials and 8 years ICU experience",
  },
  {
    id: "sample-2",
    candidateName: "James Okonkwo",
    role: "Financial Analyst",
    score: 88,
    reason: "CFA qualified with relevant sector experience",
  },
  {
    id: "sample-3",
    candidateName: "Emma Rodriguez",
    role: "Operations Manager",
    score: 91,
    reason: "Leadership track record across multi-site retail",
  },
];

export const SAMPLE_HIRING_PROGRESS: HiringProgressPoint[] = [
  { month: "Jan", hires: 4, target: 6 },
  { month: "Feb", hires: 7, target: 6 },
  { month: "Mar", hires: 5, target: 8 },
  { month: "Apr", hires: 9, target: 8 },
  { month: "May", hires: 11, target: 10 },
  { month: "Jun", hires: 8, target: 10 },
  { month: "Jul", hires: 12, target: 12 },
];

export const SAMPLE_SCORE_DISTRIBUTION: ScoreBucket[] = [
  { range: "0-19", count: 8, min: 0 },
  { range: "20-39", count: 15, min: 20 },
  { range: "40-59", count: 32, min: 40 },
  { range: "60-79", count: 54, min: 60 },
  { range: "80-100", count: 41, min: 80 },
];

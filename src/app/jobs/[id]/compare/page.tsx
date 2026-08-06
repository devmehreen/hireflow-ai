"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { CandidateComparisonView } from "@/components/jobs/candidate-comparison-view";
import { parseCandidateIdsParam } from "@/lib/validations/candidate-comparison";

export default function JobComparePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: jobId } = use(params);
  const searchParams = useSearchParams();
  const candidateIds = parseCandidateIdsParam(searchParams.get("candidateIds"));

  return <CandidateComparisonView jobId={jobId} candidateIds={candidateIds} />;
}

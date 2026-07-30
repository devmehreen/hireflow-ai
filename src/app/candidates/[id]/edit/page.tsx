"use client";

import Link from "next/link";
import { use, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { CandidateForm } from "@/components/candidates/candidate-form";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateCandidate } from "@/features/candidates/client";
import { apiFetch } from "@/lib/api/client";
import {
  candidateFullName,
  formatLocation,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import type { CandidateCreateInput } from "@/lib/validations";
import { toast } from "@/hooks/use-toast";

export default function EditCandidatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["candidate", id],
    queryFn: () =>
      apiFetch<{ candidate: CandidateWithMeta }>(`/api/candidates/${id}`),
  });

  const defaultValues = useMemo<Partial<CandidateCreateInput> | undefined>(() => {
    const c = data?.candidate;
    if (!c) return undefined;
    return {
      fullName: candidateFullName(c),
      email: c.email ?? "",
      appliedRole: c.appliedRole ?? "",
      currentStage: c.currentStage,
      phone: c.phone ?? "",
      location: formatLocation(c),
      currentJobTitle: c.currentJobTitle ?? "",
      company: c.company ?? "",
      employmentType: c.employmentType ?? "",
      salaryExpectation: c.salaryExpectation ?? "",
      yearsOfExperience: c.yearsOfExperience ?? undefined,
      source: (c.source as CandidateCreateInput["source"]) ?? undefined,
      skills: c.skills,
      summary: c.summary ?? "",
      recruiterNotes: c.recruiterNotes ?? "",
    };
  }, [data?.candidate]);

  async function handleUpdate(formData: CandidateCreateInput, cvFile?: File) {
    await updateCandidate(id, formData, cvFile);

    toast({
      title: "Candidate updated",
      description: "Changes have been saved.",
      variant: "success",
    });

    router.push(`/candidates/${id}`);
    router.refresh();
  }

  if (isLoading) {
    return (
      <DashboardShell title="Edit Candidate">
        <LoadingSkeleton showCharts={false} showStats={false} />
      </DashboardShell>
    );
  }

  if (isError || !data?.candidate) {
    return (
      <DashboardShell title="Edit Candidate">
        <div className="surface-card p-10 text-center">
          <p className="text-muted-foreground">Candidate not found.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href="/candidates">Back to candidates</Link>
          </Button>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Edit Candidate">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/candidates/${id}`} aria-label="Back to profile">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="page-heading">Edit Candidate</h1>
            <p className="page-subheading">{candidateFullName(data.candidate)}</p>
          </div>
        </div>

        <Card className="surface-card">
          <CardHeader>
            <CardTitle>Update details</CardTitle>
          </CardHeader>
          <CardContent>
            <CandidateForm
              key={`${data.candidate.id}-${data.candidate.updatedAt.toString()}`}
              defaultValues={defaultValues}
              onSubmit={handleUpdate}
              submitLabel="Save changes"
            />
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

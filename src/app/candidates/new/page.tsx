"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CandidateForm } from "@/components/candidates/candidate-form";
import { RequirePermission } from "@/components/auth/require-permission";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createCandidate } from "@/features/candidates/client";
import type { CandidateCreateInput } from "@/lib/validations";
import { toast } from "@/hooks/use-toast";

function NewCandidateForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("jobId");

  async function handleCreate(data: CandidateCreateInput, cvFile?: File) {
    const payload = jobId && !data.jobId ? { ...data, jobId } : data;
    const { candidate, application, warnings } = await createCandidate(
      payload,
      cvFile
    );

    if (!candidate?.id) {
      throw new Error(
        "The candidate was saved but the profile could not be opened. Check the candidates list."
      );
    }

    for (const warning of warnings ?? []) {
      toast({
        title: "Candidate created with warnings",
        description: warning,
        variant: "warning",
      });
    }

    if (application?.job?.id) {
      toast({
        title: "Candidate added to job",
        description: `${data.fullName} was created and linked to ${application.job.title}.`,
        variant: "success",
      });
      void router.push(`/jobs/${application.job.id}`);
      void router.refresh();
      return;
    }

    toast({
      title: "Candidate created",
      description: `${data.fullName} has been added to your talent pool.`,
      variant: "success",
    });

    void router.push(`/candidates/${candidate.id}`);
    void router.refresh();
  }

  return (
    <RequirePermission permission="MANAGE_CANDIDATES">
      <DashboardShell title="Add Candidate">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link
                href={jobId ? `/jobs/${jobId}` : "/candidates"}
                aria-label={jobId ? "Back to job" : "Back to candidates"}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="page-heading">Add Candidate</h1>
              <p className="page-subheading">
                {jobId
                  ? "Create a candidate and add them to this job"
                  : "Create a new candidate profile in your workspace"}
              </p>
            </div>
          </div>

          <Card className="surface-card">
            <CardHeader>
              <CardTitle>Candidate details</CardTitle>
            </CardHeader>
            <CardContent>
              <CandidateForm
                onSubmit={handleCreate}
                submitLabel={jobId ? "Create and add to job" : "Create candidate"}
                enableAiCvAnalysis
                showJobSelector
                preferredJobId={jobId}
                defaultValues={jobId ? { jobId } : undefined}
              />
            </CardContent>
          </Card>
        </div>
      </DashboardShell>
    </RequirePermission>
  );
}

export default function NewCandidatePage() {
  return (
    <Suspense fallback={null}>
      <NewCandidateForm />
    </Suspense>
  );
}

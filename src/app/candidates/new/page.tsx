"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CandidateForm } from "@/components/candidates/candidate-form";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createCandidate } from "@/features/candidates/client";
import type { CandidateCreateInput } from "@/lib/validations";
import { toast } from "@/hooks/use-toast";

export default function NewCandidatePage() {
  const router = useRouter();

  async function handleCreate(data: CandidateCreateInput, cvFile?: File) {
    const { candidate } = await createCandidate(data, cvFile);

    toast({
      title: "Candidate created",
      description: `${data.fullName} has been added to your talent pool.`,
      variant: "success",
    });

    router.push(`/candidates/${candidate.id}`);
    router.refresh();
  }

  return (
    <DashboardShell title="Add Candidate">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/candidates" aria-label="Back to candidates">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="page-heading">Add Candidate</h1>
            <p className="page-subheading">
              Create a new candidate profile in your workspace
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
              submitLabel="Create candidate"
              enableAiCvAnalysis
            />
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

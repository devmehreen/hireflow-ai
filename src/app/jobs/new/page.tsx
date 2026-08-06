"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RequirePermission } from "@/components/auth/require-permission";
import { JobForm } from "@/components/jobs/job-form";
import { formValuesToJobPayload } from "@/features/jobs/job-form-values";
import { jobSchema, type JobInput } from "@/lib/validations";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";

export default function NewJobPage() {
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: (data: JobInput) =>
      apiFetch<{ job: { id: string } }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (result) => {
      toast({
        title: "Job created",
        description: "Your job posting is ready.",
        variant: "success",
      });
      router.push(`/jobs/${result.job.id}`);
    },
  });

  async function handleCreate(
    data: JobInput,
    meta?: { closingDateInput?: string }
  ) {
    const payload = formValuesToJobPayload(data, meta?.closingDateInput);
    jobSchema.parse(data);
    await mutation.mutateAsync(payload as JobInput);
  }

  return (
    <RequirePermission permission="MANAGE_JOBS">
      <DashboardShell title="Create Job">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create job</h1>
          <p className="mt-1 text-muted-foreground">
            Fill in the details to publish a new role
          </p>
        </div>

        <JobForm
          onSubmit={handleCreate}
          onCancel={() => router.back()}
          submitLabel="Create job"
        />
      </div>
    </DashboardShell>
    </RequirePermission>
  );
}

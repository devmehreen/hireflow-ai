"use client";

import Link from "next/link";
import { use, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Briefcase } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RequirePermission } from "@/components/auth/require-permission";
import { JobForm } from "@/components/jobs/job-form";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  formValuesToJobPayload,
  jobToFormValues,
  type JobRecordForForm,
} from "@/features/jobs/job-form-values";
import { jobSchema, type JobInput, type JobUpdateInput } from "@/lib/validations";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";

type JobDetailResponse = JobRecordForForm & {
  id: string;
  status: string;
  closingDate: string | null;
};

export default function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["job", id],
    queryFn: () => apiFetch<{ job: JobDetailResponse }>(`/api/jobs/${id}`),
  });

  const formValues = useMemo(() => {
    if (!data?.job) return undefined;
    return jobToFormValues(data.job);
  }, [data?.job]);

  const mutation = useMutation({
    mutationFn: (payload: JobUpdateInput) =>
      apiFetch<{ job: JobDetailResponse }>(`/api/jobs/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job", id] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      toast({
        title: "Job updated",
        description: "Your changes have been saved.",
        variant: "success",
      });
      router.push(`/jobs/${id}`);
    },
  });

  async function handleUpdate(
    formData: JobInput,
    meta?: { status?: string; closingDateInput?: string }
  ) {
    const payload: JobUpdateInput = {
      ...formValuesToJobPayload(formData, meta?.closingDateInput),
      ...(meta?.status ? { status: meta.status as JobUpdateInput["status"] } : {}),
    };
    jobSchema.parse(formData);
    await mutation.mutateAsync(payload);
  }

  if (isLoading) {
    return (
      <DashboardShell title="Edit Job">
        <LoadingSkeleton showCharts={false} showStats={false} />
      </DashboardShell>
    );
  }

  if (isError || !data?.job || !formValues) {
    return (
      <DashboardShell title="Edit Job">
        <EmptyState
          icon={Briefcase}
          title="Unable to load job"
          description="This job may have been deleted or you do not have access."
          action={{ label: "Back to jobs", href: "/jobs" }}
        />
      </DashboardShell>
    );
  }

  return (
    <RequirePermission permission="EDIT_JOBS">
    <DashboardShell title={`Edit ${data.job.title}`}>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/jobs/${id}`} aria-label="Back to job details">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Edit job</h1>
            <p className="mt-1 text-muted-foreground">
              Update the saved details for this role
            </p>
          </div>
        </div>

        <JobForm
          key={id}
          defaultValues={formValues}
          initialClosingDate={data.job.closingDate}
          initialStatus={data.job.status}
          showStatus
          onSubmit={handleUpdate}
          onCancel={() => router.push(`/jobs/${id}`)}
          submitLabel="Save changes"
        />
      </div>
    </DashboardShell>
    </RequirePermission>
  );
}

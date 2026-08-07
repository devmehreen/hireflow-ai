"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Copy,
  Edit,
  Loader2,
  MapPin,
  Users,
} from "lucide-react";
import { PublishJobDialog } from "@/components/jobs/publish-job-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import {
  JobApplicantsSection,
  type JobApplicant,
} from "@/components/jobs/job-applicants-section";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { formatCurrency, formatDate, pipelineStageLabel } from "@/lib/utils";
import {
  formatExpectedHireDate,
  getCalendarDaysUntilDeadline,
  getHiringDeadlineStatus,
  getHiringDeadlineStatusLabel,
} from "@/features/jobs/hiring-deadline";
import { toast } from "@/hooks/use-toast";
import { JobStaffingBadge } from "@/components/jobs/job-staffing-badge";
import { deriveJobStaffingStatus, type JobStaffingStatus } from "@/features/jobs/job-staffing-status";

interface JobDetail {
  id: string;
  title: string;
  description: string;
  status: string;
  department: string | null;
  employmentType: string;
  workArrangement: string;
  location: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  requiredSkills: string[];
  benefits: string[];
  closingDate: string | null;
  createdAt: string;
  staffingStatus?: JobStaffingStatus;
  _count: { applications: number };
}

interface Application extends JobApplicant {}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: jobData, isLoading: jobLoading } = useQuery({
    queryKey: ["job", id],
    queryFn: () => apiFetch<{ job: JobDetail }>(`/api/jobs/${id}`),
  });

  const { data: appsData, isLoading: appsLoading } = useQuery({
    queryKey: ["job-applications", id],
    queryFn: () =>
      apiFetch<{ applications: Application[] }>(
        `/api/applications${buildQuery({ jobId: id, limit: 50 })}`
      ),
  });

  const archiveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/jobs/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "ARCHIVED" }),
      }),
    onSuccess: () => {
      toast({ title: "Job archived", variant: "success" });
      queryClient.invalidateQueries({ queryKey: ["job", id] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ job: { id: string } }>(`/api/jobs/${id}/duplicate`, {
        method: "POST",
      }),
    onSuccess: (result) => {
      toast({ title: "Job duplicated", variant: "success" });
      router.push(`/jobs/${result.job.id}`);
    },
  });

  const job = jobData?.job;
  const applications = appsData?.applications ?? [];
  const staffingStatus =
    job?.staffingStatus ??
    deriveJobStaffingStatus(
      applications.map((application) => ({ stage: application.stage }))
    );
  const deadlineStatus =
    job?.closingDate && job.status === "OPEN"
      ? getHiringDeadlineStatus(
          getCalendarDaysUntilDeadline(job.closingDate),
          job.status
        )
      : null;
  const deadlineBadgeVariant: Record<
    NonNullable<typeof deadlineStatus>,
    "success" | "warning" | "destructive" | "secondary"
  > = {
    on_track: "success",
    due_soon: "warning",
    due_today: "warning",
    overdue: "destructive",
  };

  const STATUS_VARIANT: Record<
    string,
    "default" | "secondary" | "success" | "warning" | "destructive" | "outline"
  > = {
    OPEN: "success",
    DRAFT: "secondary",
    PAUSED: "warning",
    CLOSED: "outline",
    ARCHIVED: "destructive",
  };

  if (jobLoading) {
    return (
      <DashboardShell title="Job Details">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  if (!job) {
    return (
      <DashboardShell title="Job Details">
        <EmptyState
          icon={Users}
          title="Job not found"
          description="This job may have been deleted or you don't have access."
          action={{ label: "Back to jobs", href: "/jobs" }}
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={job.title}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
              <Badge variant={STATUS_VARIANT[job.status] ?? "secondary"}>
                {pipelineStageLabel(job.status)}
              </Badge>
              <JobStaffingBadge status={staffingStatus} />
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
              {job.department && <span>{job.department}</span>}
              <span>{pipelineStageLabel(job.employmentType)}</span>
              <span>{pipelineStageLabel(job.workArrangement)}</span>
              {job.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {job.location}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <PermissionGate permission="MANAGE_JOBS">
              {job.status === "DRAFT" && <PublishJobDialog jobId={id} />}
            </PermissionGate>
            <PermissionGate permission="EDIT_JOBS">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/jobs/${id}/edit`}>
                  <Edit className="h-4 w-4" />
                  Edit
                </Link>
              </Button>
            </PermissionGate>
            <PermissionGate permission="MANAGE_JOBS">
              <Button
                variant="outline"
                size="sm"
                onClick={() => duplicateMutation.mutate()}
                disabled={duplicateMutation.isPending}
              >
                {duplicateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                Duplicate
              </Button>
            </PermissionGate>
            <PermissionGate permission="ARCHIVE_JOBS">
              <Button
                variant="outline"
                size="sm"
                onClick={() => archiveMutation.mutate()}
                disabled={archiveMutation.isPending || job.status === "ARCHIVED"}
              >
                <Archive className="h-4 w-4" />
                Archive
              </Button>
            </PermissionGate>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Description</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {job.description}
                </p>
              </CardContent>
            </Card>

            <JobApplicantsSection
              jobId={id}
              jobTitle={job.title}
              applications={applications}
              isLoading={appsLoading}
            />
          </div>

          <div className="space-y-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {(job.salaryMin || job.salaryMax) && (
                  <div>
                    <p className="text-muted-foreground">Salary range</p>
                    <p className="font-medium">
                      {job.salaryMin ? formatCurrency(job.salaryMin, job.salaryCurrency) : "—"}
                      {" – "}
                      {job.salaryMax ? formatCurrency(job.salaryMax, job.salaryCurrency) : "—"}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-muted-foreground">Expected hire date</p>
                  {job.closingDate ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {formatExpectedHireDate(job.closingDate)}
                      </p>
                      {deadlineStatus ? (
                        <Badge variant={deadlineBadgeVariant[deadlineStatus]}>
                          {getHiringDeadlineStatusLabel(deadlineStatus)}
                        </Badge>
                      ) : null}
                    </div>
                  ) : (
                    <p className="font-medium text-muted-foreground">Not set</p>
                  )}
                </div>
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">{formatDate(job.createdAt)}</p>
                </div>
                {job.requiredSkills.length > 0 && (
                  <div>
                    <p className="mb-2 text-muted-foreground">Required skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {job.requiredSkills.map((skill) => (
                        <Badge key={skill} variant="secondary">{skill}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {job.benefits.length > 0 && (
                  <div>
                    <p className="mb-2 text-muted-foreground">Benefits</p>
                    <div className="flex flex-wrap gap-1.5">
                      {job.benefits.map((b) => (
                        <Badge key={b} variant="outline">{b}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

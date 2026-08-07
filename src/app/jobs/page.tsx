"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Plus, Search } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PermissionGate } from "@/components/auth/permission-gate";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { JobRowActions } from "@/components/jobs/job-row-actions";
import { JobStaffingBadge } from "@/components/jobs/job-staffing-badge";
import { usePermissions } from "@/hooks/use-permissions";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { formatDate, pipelineStageLabel } from "@/lib/utils";
import type { JobStaffingStatus } from "@/features/jobs/job-staffing-status";

interface Job {
  id: string;
  title: string;
  status: string;
  staffingStatus: JobStaffingStatus;
  department: string | null;
  employmentType: string;
  workArrangement: string;
  location: string | null;
  createdAt: string;
  _count: { applications: number };
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "warning" | "destructive" | "outline"> = {
  OPEN: "success",
  DRAFT: "secondary",
  PAUSED: "warning",
  CLOSED: "outline",
  ARCHIVED: "destructive",
};

export default function JobsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const { can } = usePermissions();

  const { data, isLoading } = useQuery({
    queryKey: ["jobs", search, status],
    queryFn: () =>
      apiFetch<{ jobs: Job[]; pagination: { total: number } }>(
        `/api/jobs${buildQuery({
          search: search || undefined,
          status: status === "all" ? undefined : status,
          limit: 50,
        })}`
      ),
  });

  return (
    <DashboardShell title="Jobs">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="page-heading">Jobs</h1>
            <p className="page-subheading">
              Manage open roles and track applicant volume
            </p>
          </div>
          <PermissionGate permission="MANAGE_JOBS">
            <Button asChild>
              <Link href="/jobs/new">
                <Plus />
                Create job
              </Link>
            </Button>
          </PermissionGate>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="OPEN">Open</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="PAUSED">Paused</SelectItem>
              <SelectItem value="CLOSED">Closed</SelectItem>
              <SelectItem value="ARCHIVED">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <LoadingSkeleton showCharts={false} />
        ) : !data?.jobs.length ? (
          <EmptyState
            icon={Briefcase}
            title="No jobs found"
            description="Create your first job posting to start receiving applications."
            action={
              can("MANAGE_JOBS")
                ? { label: "Create job", href: "/jobs/new" }
                : undefined
            }
          />
        ) : (
          <Card className="surface-card">
            <CardHeader>
              <CardTitle>All jobs</CardTitle>
              <CardDescription>
                {data.pagination.total} job{data.pagination.total !== 1 ? "s" : ""} total
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Staffing</th>
                      <th>Department</th>
                      <th>Type</th>
                      <th>Applicants</th>
                      <th>Created</th>
                      <th className="w-12">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.jobs.map((job) => (
                      <tr key={job.id}>
                        <td>
                          <Link
                            href={`/jobs/${job.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {job.title}
                          </Link>
                          {job.location && (
                            <p className="mt-0.5 text-xs text-muted-foreground">{job.location}</p>
                          )}
                        </td>
                        <td>
                          <Badge variant={STATUS_VARIANT[job.status] ?? "secondary"}>
                            {pipelineStageLabel(job.status)}
                          </Badge>
                        </td>
                        <td>
                          <JobStaffingBadge status={job.staffingStatus} />
                        </td>
                        <td className="text-muted-foreground">
                          {job.department ?? "—"}
                        </td>
                        <td className="text-muted-foreground">
                          {pipelineStageLabel(job.employmentType)}
                        </td>
                        <td className="font-medium">
                          {job._count.applications}
                        </td>
                        <td className="text-muted-foreground">
                          {formatDate(job.createdAt)}
                        </td>
                        <td className="text-right">
                          <JobRowActions jobId={job.id} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}

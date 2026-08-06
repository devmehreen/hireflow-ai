import type { JobStatus } from "@prisma/client";
import { AppError } from "@/lib/api/errors";

export const LINKABLE_JOB_STATUSES = ["OPEN"] as const satisfies readonly JobStatus[];

export type LinkableJobStatus = (typeof LINKABLE_JOB_STATUSES)[number];

export function isJobLinkable(status: JobStatus): status is LinkableJobStatus {
  return (LINKABLE_JOB_STATUSES as readonly JobStatus[]).includes(status);
}

export function assertJobLinkable(status: JobStatus) {
  if (!isJobLinkable(status)) {
    throw new AppError(
      "Only open jobs can accept new applications. Choose an open job or leave the candidate in the talent pool.",
      400
    );
  }
}

export function jobStatusLabel(status: JobStatus) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

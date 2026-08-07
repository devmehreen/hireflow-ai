import type { ApplicationStatus, PipelineStage } from "@prisma/client";

export type JobStaffingStatus = "OPEN" | "OFFER_PENDING" | "FILLED";

export type JobStaffingApplicationRef = {
  stage: PipelineStage | string;
  status?: ApplicationStatus | string;
};

const EXCLUDED_STATUSES = new Set<ApplicationStatus>(["WITHDRAWN"]);

export function deriveJobStaffingStatus(
  applications: JobStaffingApplicationRef[]
): JobStaffingStatus {
  const relevantApplications = applications.filter(
    (application) =>
      !application.status || !EXCLUDED_STATUSES.has(application.status as ApplicationStatus)
  );

  const hasHired = relevantApplications.some(
    (application) => application.stage === "HIRED"
  );
  if (hasHired) {
    return "FILLED";
  }

  const hasOffer = relevantApplications.some(
    (application) => application.stage === "OFFER"
  );
  if (hasOffer) {
    return "OFFER_PENDING";
  }

  return "OPEN";
}

export function jobStaffingStatusLabel(status: JobStaffingStatus): string {
  switch (status) {
    case "OFFER_PENDING":
      return "Offer pending";
    case "FILLED":
      return "Filled";
    default:
      return "Open";
  }
}

export const JOB_STAFFING_BADGE_VARIANT: Record<
  JobStaffingStatus,
  "default" | "secondary" | "success" | "warning" | "destructive" | "outline"
> = {
  OPEN: "outline",
  OFFER_PENDING: "warning",
  FILLED: "success",
};

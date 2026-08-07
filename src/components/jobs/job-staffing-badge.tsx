import { Badge } from "@/components/ui/badge";
import {
  JOB_STAFFING_BADGE_VARIANT,
  jobStaffingStatusLabel,
  type JobStaffingStatus,
} from "@/features/jobs/job-staffing-status";

interface JobStaffingBadgeProps {
  status: JobStaffingStatus;
  className?: string;
}

export function JobStaffingBadge({ status, className }: JobStaffingBadgeProps) {
  return (
    <Badge variant={JOB_STAFFING_BADGE_VARIANT[status]} className={className}>
      {jobStaffingStatusLabel(status)}
    </Badge>
  );
}

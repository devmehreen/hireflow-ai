"use client";

import { Suspense } from "react";
import { PermissionGate } from "@/components/auth/permission-gate";
import { RecruitmentAssistant } from "@/components/assistant/recruitment-assistant";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";

export default function AssistantPage() {
  return (
    <DashboardShell title="AI Assistant">
      <PermissionGate permission="VIEW_CANDIDATES">
        <Suspense fallback={<LoadingSkeleton showCharts={false} showStats={false} />}>
          <RecruitmentAssistant />
        </Suspense>
      </PermissionGate>
    </DashboardShell>
  );
}

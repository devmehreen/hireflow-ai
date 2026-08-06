"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GripVertical, Loader2, Workflow } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { usePermissions } from "@/hooks/use-permissions";
import { ScoreBadge } from "@/components/shared/score-badge";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api/client";
import { pipelineStageLabel, cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getStageColumnClassName, getStageColumnStyle } from "@/lib/stage-colours";

const PIPELINE_STAGES = [
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "ASSESSMENT",
  "FINAL_INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const;

type Stage = (typeof PIPELINE_STAGES)[number];

interface Application {
  id: string;
  stage: Stage;
  aiScore: number | null;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
  };
  job: { id: string; title: string };
}

const STAGE_COLORS: Record<Stage, string> = Object.fromEntries(
  PIPELINE_STAGES.map((stage) => [stage, getStageColumnClassName(stage)])
) as Record<Stage, string>;

export default function PipelinePage() {
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManagePipeline = can("MANAGE_PIPELINE");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["pipeline-applications"],
    queryFn: () =>
      apiFetch<{ applications: Application[] }>(
        "/api/applications?limit=100&status=ACTIVE"
      ),
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: Stage }) =>
      apiFetch(`/api/applications/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-applications"] });
      toast({ title: "Stage updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to move candidate", description: err.message, variant: "destructive" });
    },
  });

  const applicationsByStage = useMemo(() => {
    const map = Object.fromEntries(
      PIPELINE_STAGES.map((s) => [s, [] as Application[]])
    ) as Record<Stage, Application[]>;

    for (const app of data?.applications ?? []) {
      if (map[app.stage]) {
        map[app.stage].push(app);
      }
    }
    return map;
  }, [data?.applications]);

  const handleDragStart = useCallback((e: React.DragEvent, appId: string) => {
    e.dataTransfer.setData("application/id", appId);
    e.dataTransfer.effectAllowed = "move";
    setDraggedId(appId);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDragOverStage(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, stage: Stage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStage(stage);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetStage: Stage) => {
      e.preventDefault();
      const appId = e.dataTransfer.getData("application/id");
      setDragOverStage(null);
      setDraggedId(null);

      if (!appId) return;

      const app = data?.applications.find((a) => a.id === appId);
      if (app && app.stage !== targetStage) {
        moveMutation.mutate({ id: appId, stage: targetStage });
      }
    },
    [data?.applications, moveMutation]
  );

  if (isLoading) {
    return (
      <DashboardShell title="Pipeline">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  const totalApps = data?.applications.length ?? 0;

  return (
    <DashboardShell title="Pipeline">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Pipeline</h1>
            <p className="mt-1 text-muted-foreground">
              {canManagePipeline
                ? `Drag candidates between stages · ${totalApps} active`
                : `View-only pipeline · ${totalApps} active`}
            </p>
          </div>
          {moveMutation.isPending && (
            <Badge variant="secondary" className="gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              Updating...
            </Badge>
          )}
        </div>

        {totalApps === 0 ? (
          <EmptyState
            icon={Workflow}
            title="Pipeline is empty"
            description="Applications will appear here once candidates apply to your jobs."
            action={{ label: "View jobs", href: "/jobs" }}
          />
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage}
                className={cn(
                  "flex w-72 shrink-0 flex-col rounded-xl",
                  STAGE_COLORS[stage],
                  dragOverStage === stage && "ring-2 ring-primary ring-offset-2"
                )}
                style={getStageColumnStyle(stage)}
                onDragOver={canManagePipeline ? (e) => handleDragOver(e, stage) : undefined}
                onDragLeave={canManagePipeline ? () => setDragOverStage(null) : undefined}
                onDrop={canManagePipeline ? (e) => handleDrop(e, stage) : undefined}
              >
                <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
                  <h3 className="text-sm font-semibold">
                    {pipelineStageLabel(stage)}
                  </h3>
                  <Badge variant="secondary" className="text-xs">
                    {applicationsByStage[stage].length}
                  </Badge>
                </div>

                <div className="flex-1 space-y-2 p-3 min-h-[200px]">
                  {applicationsByStage[stage].map((app) => (
                    <div
                      key={app.id}
                      draggable={canManagePipeline}
                      onDragStart={
                        canManagePipeline
                          ? (e) => handleDragStart(e, app.id)
                          : undefined
                      }
                      onDragEnd={canManagePipeline ? handleDragEnd : undefined}
                      className={cn(
                        "surface-card rounded-lg border border-white/20 p-3 shadow-sm transition-all dark:border-gray-700/30",
                        canManagePipeline &&
                          "cursor-grab active:cursor-grabbing",
                        draggedId === app.id && "opacity-50"
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {canManagePipeline ? (
                          <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/candidates/${app.candidate.id}`}
                            className="font-medium text-sm hover:text-primary hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {app.candidate.firstName} {app.candidate.lastName}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {app.job.title}
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            {app.aiScore != null && (
                              <ScoreBadge score={app.aiScore} showLabel={false} className="text-[10px]" />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

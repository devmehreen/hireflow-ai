import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  className?: string;
  showHeader?: boolean;
  showStats?: boolean;
  showCharts?: boolean;
}

export function LoadingSkeleton({
  className,
  showHeader = true,
  showStats = true,
  showCharts = true,
}: LoadingSkeletonProps) {
  return (
    <div className={cn("space-y-6", className)}>
      {showHeader && (
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
      )}

      {showStats && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="surface-card space-y-3 p-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
      )}

      {showCharts && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface-card space-y-4 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-[240px] w-full rounded-lg" />
          </div>
          <div className="surface-card space-y-4 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-[240px] w-full rounded-lg" />
          </div>
        </div>
      )}

      <div className="surface-card space-y-4 p-6">
        <Skeleton className="h-5 w-36" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

export function JobMatchResultSkeleton() {
  return (
    <div
      className="space-y-6 pt-2 animate-in fade-in-0 duration-300"
      role="status"
      aria-label="Loading AI assessment"
    >
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-border/50 bg-muted/10 p-8">
        <Skeleton className="h-36 w-36 rounded-full" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
    </div>
  );
}

export function InterviewQuestionsSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Generating interview questions">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-2 rounded-xl border border-border/40 p-4">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      ))}
    </div>
  );
}

export function RecruiterEmailSkeleton() {
  return (
    <div className="space-y-4 animate-in fade-in-0 duration-200" role="status" aria-label="Generating email">
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    </div>
  );
}

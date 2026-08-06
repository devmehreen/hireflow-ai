import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SampleDataBadgeProps {
  className?: string;
}

export function SampleDataBadge({ className }: SampleDataBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 shrink-0 px-1.5 text-[10px] font-normal text-muted-foreground",
        className
      )}
      aria-label="Sample data"
    >
      Sample data
    </Badge>
  );
}

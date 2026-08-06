import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface NoteVisibilityBadgeProps {
  isPrivate: boolean;
}

export function NoteVisibilityBadge({ isPrivate }: NoteVisibilityBadgeProps) {
  if (isPrivate) {
    return (
      <Badge
        variant="outline"
        className="h-5 gap-1 px-1.5 text-[10px] font-normal text-muted-foreground"
        aria-label="Private note"
      >
        <Lock className="h-3 w-3 shrink-0" aria-hidden />
        Private
      </Badge>
    );
  }

  return (
    <Badge
      variant="secondary"
      className="h-5 px-1.5 text-[10px] font-normal"
      aria-label="Shared note"
    >
      Shared
    </Badge>
  );
}

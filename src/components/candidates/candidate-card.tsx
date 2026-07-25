import Link from "next/link";
import { MapPin, MessageSquare, Sparkles } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn, getInitials, pipelineStageLabel } from "@/lib/utils";

const AVATAR_COLORS = [
  "bg-emerald/15 text-emerald",
  "bg-primary/10 text-primary",
  "bg-amber/15 text-amber",
  "bg-muted text-muted-foreground",
];

function avatarColor(name: string) {
  const index = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

function estimateExperience(skills: string[]): string {
  if (skills.length >= 8) return "8+ years";
  if (skills.length >= 5) return "5+ years";
  if (skills.length >= 3) return "3+ years";
  return "1+ years";
}

export interface CandidateCardData {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  city?: string | null;
  country?: string | null;
  skills?: string[];
  tags?: string[];
  source?: string | null;
  summary?: string | null;
  reason?: string;
  aiScore?: number;
  stage?: string;
  appliedRole?: string;
}

interface CandidateCardProps {
  candidate: CandidateCardData;
}

export function CandidateCard({ candidate }: CandidateCardProps) {
  const fullName = `${candidate.firstName} ${candidate.lastName}`;
  const location = [candidate.city, candidate.country].filter(Boolean).join(", ");
  const skills = candidate.skills ?? [];
  const notesPreview =
    candidate.summary?.slice(0, 100) ??
    candidate.reason ??
    (candidate.source ? `Sourced via ${candidate.source}` : null);

  return (
    <Link href={`/candidates/${candidate.id}`}>
      <Card className="surface-card-hover group h-full">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <Avatar className="h-12 w-12 ring-2 ring-border/60">
              <AvatarFallback
                className={cn(
                  "text-sm font-semibold",
                  avatarColor(fullName)
                )}
              >
                {getInitials(candidate.firstName, candidate.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="font-semibold group-hover:text-primary">{fullName}</p>
              {candidate.appliedRole && (
                <p className="truncate text-sm text-muted-foreground">
                  {candidate.appliedRole}
                </p>
              )}
              {location && (
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {location}
                </p>
              )}
            </div>
            {candidate.aiScore != null && (
              <div className="shrink-0 text-right">
                <div className="flex items-center gap-1 text-emerald">
                  <Sparkles className="h-3 w-3" />
                  <span className="text-sm font-semibold">{Math.round(candidate.aiScore)}%</span>
                </div>
                <p className="text-[10px] text-muted-foreground">AI Match</p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {candidate.stage && (
              <Badge variant="secondary" className="text-[10px]">
                {pipelineStageLabel(candidate.stage)}
              </Badge>
            )}
            <Badge variant="outline" className="text-[10px]">
              {estimateExperience(skills)} exp.
            </Badge>
            {candidate.tags?.slice(0, 1).map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px]">
                {tag}
              </Badge>
            ))}
          </div>

          {skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {skills.slice(0, 4).map((skill) => (
                <Badge key={skill} variant="secondary" className="text-[10px] font-normal">
                  {skill}
                </Badge>
              ))}
              {skills.length > 4 && (
                <Badge variant="outline" className="text-[10px]">
                  +{skills.length - 4}
                </Badge>
              )}
            </div>
          )}

          {notesPreview && (
            <div className="mt-3 flex gap-2 rounded-lg bg-muted/40 px-3 py-2">
              <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {notesPreview}
                {candidate.summary && candidate.summary.length > 100 ? "…" : ""}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

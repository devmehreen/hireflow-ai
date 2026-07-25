"use client";

import {
  Briefcase,
  Calendar,
  MessageSquare,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

export type ActivityType =
  | "application"
  | "interview"
  | "ai_score"
  | "hire"
  | "comment"
  | "job";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  timestamp: Date | string;
  actor?: string;
}

interface RecentActivityProps {
  activities?: ActivityItem[];
  title?: string;
  description?: string;
  className?: string;
}

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  application: UserPlus,
  interview: Calendar,
  ai_score: Sparkles,
  hire: Briefcase,
  comment: MessageSquare,
  job: Briefcase,
};

const ACTIVITY_COLORS: Record<ActivityType, string> = {
  application: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  interview: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  ai_score: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  hire: "bg-success/10 text-success",
  comment: "bg-muted text-muted-foreground",
  job: "bg-primary/10 text-primary",
};

const DEFAULT_ACTIVITIES: ActivityItem[] = [
  {
    id: "1",
    type: "application",
    title: "New application received",
    description: "Sarah Chen applied for Senior Frontend Engineer",
    timestamp: new Date(Date.now() - 12 * 60 * 1000),
    actor: "System",
  },
  {
    id: "2",
    type: "ai_score",
    title: "AI screening completed",
    description: "James Wilson scored 87/100 for Product Designer",
    timestamp: new Date(Date.now() - 45 * 60 * 1000),
    actor: "HireFlow AI",
  },
  {
    id: "3",
    type: "interview",
    title: "Interview scheduled",
    description: "Technical interview with Emma Roberts on Tuesday",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    actor: "Alex Morgan",
  },
  {
    id: "4",
    type: "hire",
    title: "Offer accepted",
    description: "Michael Torres joined as DevOps Engineer",
    timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
    actor: "HR Team",
  },
  {
    id: "5",
    type: "job",
    title: "New job published",
    description: "Data Scientist role is now live",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
    actor: "Alex Morgan",
  },
];

export function RecentActivity({
  activities = DEFAULT_ACTIVITIES,
  title = "Recent Activity",
  description = "Latest updates across your hiring pipeline",
  className,
}: RecentActivityProps) {
  return (
    <Card className={cn("glass-card border-white/20 dark:border-gray-700/30", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity, index) => {
            const Icon = ACTIVITY_ICONS[activity.type];
            const colorClass = ACTIVITY_COLORS[activity.type];

            return (
              <div key={activity.id} className="relative flex gap-4">
                {index < activities.length - 1 && (
                  <span
                    className="absolute left-5 top-10 h-[calc(100%-8px)] w-px bg-border"
                    aria-hidden
                  />
                )}
                <div
                  className={cn(
                    "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                    colorClass
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium leading-none">
                      {activity.title}
                    </p>
                    <time className="shrink-0 text-xs text-muted-foreground">
                      {formatRelativeTime(activity.timestamp)}
                    </time>
                  </div>
                  {activity.description && (
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {activity.description}
                    </p>
                  )}
                  {activity.actor && (
                    <p className="mt-1 text-xs text-muted-foreground/80">
                      by {activity.actor}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

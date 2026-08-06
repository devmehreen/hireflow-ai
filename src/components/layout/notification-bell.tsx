"use client";



import { useEffect } from "react";

import { useRouter } from "next/navigation";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "next-auth/react";

import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";

import {

  DropdownMenu,

  DropdownMenuContent,

  DropdownMenuLabel,

  DropdownMenuSeparator,

  DropdownMenuTrigger,

} from "@/components/ui/dropdown-menu";

import { apiFetch } from "@/lib/api/client";

import { cn, formatRelativeTime } from "@/lib/utils";

import type { NotificationCategory } from "@/lib/notifications/targeted-notifications";

import { dedupeNotificationsById } from "@/lib/notifications/dedupe-notifications";

import { notificationsQueryKey } from "@/lib/notifications/query-keys";



interface NotificationRecord {

  id: string;

  title: string;

  message: string;

  link: string | null;

  isRead: boolean;

  createdAt: string;

  metadata: {

    category?: NotificationCategory;

    candidateId?: string;

  } | null;

}



interface NotificationsResponse {

  notifications: NotificationRecord[];

  unreadCount: number;

}



const CATEGORY_LABELS: Record<NotificationCategory, string> = {

  candidate_added: "Candidate",

  cv_analysis: "CV analysis",

  job_match: "Job match",

  interview_questions: "Interview",

  team_note: "Team note",

  stage_changed: "Pipeline",

  welcome: "Welcome",

  test: "Test",

  interview_scheduled: "Interview",

  interview_updated: "Interview",

  interview_rescheduled: "Interview",
  interview_cancelled: "Interview",

  offer_pending: "Offer",

};



function formatUnreadBadge(count: number): string {

  if (count > 99) return "99+";

  return String(count);

}



function getCategoryLabel(metadata: NotificationRecord["metadata"]): string | null {

  const category = metadata?.category;

  if (!category || !(category in CATEGORY_LABELS)) return null;

  return CATEGORY_LABELS[category as NotificationCategory];

}



export function NotificationBell() {

  const router = useRouter();

  const queryClient = useQueryClient();

  const { data: session, status } = useSession();



  const userId = session?.user?.id;

  const organisationId = session?.user?.organisationId;

  const queryKey = notificationsQueryKey(userId, organisationId);



  useEffect(() => {

    if (status === "unauthenticated") {

      queryClient.removeQueries({ queryKey: ["notifications"] });

    }

  }, [queryClient, status]);



  const { data, refetch, isFetching } = useQuery({

    queryKey,

    queryFn: () => apiFetch<NotificationsResponse>("/api/notifications?limit=20"),

    enabled: Boolean(userId && organisationId),

    staleTime: 15_000,

    refetchInterval: 30_000,

    refetchOnWindowFocus: true,

  });



  const markReadMutation = useMutation({

    mutationFn: (ids: string[]) =>

      apiFetch("/api/notifications", {

        method: "PATCH",

        body: JSON.stringify({ ids }),

      }),

    onSuccess: () => {

      queryClient.invalidateQueries({ queryKey });

    },

  });



  const markAllMutation = useMutation({

    mutationFn: () =>

      apiFetch("/api/notifications", {

        method: "PATCH",

        body: JSON.stringify({ markAll: true }),

      }),

    onSuccess: () => {

      queryClient.invalidateQueries({ queryKey });

    },

  });



  const notifications = dedupeNotificationsById(data?.notifications ?? []);

  const unreadCount = data?.unreadCount ?? 0;



  async function handleNotificationClick(notification: NotificationRecord) {

    if (!notification.isRead) {

      await markReadMutation.mutateAsync([notification.id]);

    }



    const href =

      notification.link ??

      (notification.metadata?.candidateId

        ? `/candidates/${notification.metadata.candidateId}`

        : null);



    if (href) {

      router.push(href);

    }

  }



  return (

    <DropdownMenu

      onOpenChange={(open) => {

        if (open) {

          void refetch();

        }

      }}

    >

      <DropdownMenuTrigger asChild>

        <Button

          variant="ghost"

          size="icon"

          className="relative"

          aria-label={

            unreadCount > 0

              ? `Notifications, ${unreadCount} unread`

              : "Notifications"

          }

        >

          <Bell className="h-4 w-4" />

          {unreadCount > 0 && (

            <span

              className={cn(

                "absolute right-1.5 top-1.5 flex h-4 items-center justify-center rounded-full bg-emerald text-[10px] font-medium text-white",

                unreadCount > 9 ? "min-w-4 px-1" : "w-4"

              )}

              aria-hidden

            >

              {formatUnreadBadge(unreadCount)}

            </span>

          )}

        </Button>

      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-96 p-0">

        <div className="flex items-center justify-between px-4 py-3">

          <DropdownMenuLabel className="p-0 text-sm font-semibold">

            Notifications

          </DropdownMenuLabel>

          {unreadCount > 0 && (

            <Button

              type="button"

              variant="ghost"

              size="sm"

              className="h-7 px-2 text-xs text-muted-foreground"

              disabled={markAllMutation.isPending}

              onClick={() => markAllMutation.mutate()}

            >

              Mark all as read

            </Button>

          )}

        </div>

        <DropdownMenuSeparator className="m-0" />

        {notifications.length === 0 ? (

          <div className="px-6 py-10 text-center">

            <Bell className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" aria-hidden />

            <p className="text-sm font-medium">No notifications yet</p>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">

              Updates about interviews, candidates and team activity will appear here.

            </p>

          </div>

        ) : (

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">

            {notifications.map((notification) => {

              const categoryLabel = getCategoryLabel(notification.metadata);



              return (

                <button

                  key={notification.id}

                  type="button"

                  onClick={() => handleNotificationClick(notification)}

                  className={cn(

                    "flex w-full flex-col gap-1 border-b border-border/40 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/40 focus:outline-none focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",

                    !notification.isRead && "bg-primary/[0.03]"

                  )}

                >

                  <div className="flex items-start justify-between gap-2">

                    <span

                      className={cn(

                        "text-sm leading-snug",

                        !notification.isRead ? "font-semibold" : "font-medium"

                      )}

                    >

                      {notification.title}

                    </span>

                    {!notification.isRead && (

                      <span

                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald"

                        aria-hidden

                      />

                    )}

                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">

                    {notification.message}

                  </p>

                  <div className="flex items-center gap-2 pt-0.5">

                    {categoryLabel && (

                      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">

                        {categoryLabel}

                      </span>

                    )}

                    <time

                      className="text-[10px] text-muted-foreground"

                      dateTime={notification.createdAt}

                    >

                      {formatRelativeTime(notification.createdAt)}

                    </time>

                  </div>

                </button>

              );

            })}

          </div>

        )}

      </DropdownMenuContent>

    </DropdownMenu>

  );

}



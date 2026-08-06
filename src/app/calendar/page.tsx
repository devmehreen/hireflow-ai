"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Video,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import {
  InterviewDetailsDialog,
  InterviewEventButton,
} from "@/components/calendar/interview-details-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { z } from "zod";
import { useSession } from "next-auth/react";
import { interviewSchema, type InterviewInput } from "@/lib/validations";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  interviewScheduleSummaryQueryKey,
  interviewsListQueryKey,
} from "@/lib/interviews/query-keys";
import { useScheduleInterview } from "@/features/interviews/use-schedule-interview";
import { usePermissions } from "@/hooks/use-permissions";
import {
  getCalendarDayKeys,
  getLocalDateKey,
  isCurrentMonthDay,
  isScheduledOnLocalDay,
} from "@/features/interviews/interview-scheduling";
import { INTERVIEW_TYPE_LABELS } from "@/features/interviews/interview-display";
import type {
  CalendarInterviewSummary,
  InterviewDialogMode,
} from "@/features/interviews/types";

const calendarInterviewSchema = interviewSchema.extend({
  scheduledAt: z.string().min(1, "Scheduled date is required"),
});

type CalendarInterviewInput = z.infer<typeof calendarInterviewSchema>;

interface ScheduleSummary {
  timezone: string;
  interviewsToday: number;
  upcomingInterviews: CalendarInterviewSummary[];
  calendarRange: {
    from: string;
    to: string;
  };
}

interface ApplicationOption {
  id: string;
  candidate: { firstName: string; lastName: string };
  job: { title: string };
}

const TYPE_ICONS: Record<string, typeof Video> = {
  VIDEO: Video,
  IN_PERSON: MapPin,
  PHONE: Clock,
  PANEL: Video,
  TECHNICAL: Video,
  BEHAVIOURAL: Clock,
};

export default function CalendarPage() {
  const { data: session } = useSession();
  const { can } = usePermissions();
  const canScheduleInterviews = can("SCHEDULE_INTERVIEWS");
  const userId = session?.user?.id;
  const organisationId = session?.user?.organisationId;
  const [showForm, setShowForm] = useState(false);
  const [selectedInterviewId, setSelectedInterviewId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<InterviewDialogMode>("view");

  const now = new Date();

  useEffect(() => {
    if (!canScheduleInterviews && showForm) {
      setShowForm(false);
    }
  }, [canScheduleInterviews, showForm]);

  const { data: scheduleSummary, isLoading: summaryLoading } = useQuery({
    queryKey: interviewScheduleSummaryQueryKey(userId, organisationId),
    queryFn: () => apiFetch<ScheduleSummary>("/api/interviews/schedule-summary"),
    enabled: Boolean(userId && organisationId),
  });

  const timezone = scheduleSummary?.timezone ?? "UTC";
  const calendarRange = scheduleSummary?.calendarRange;

  const { data: interviewsData, isLoading: interviewsLoading } = useQuery({
    queryKey: interviewsListQueryKey(
      calendarRange?.from,
      calendarRange?.to,
      userId,
      organisationId
    ),
    queryFn: () =>
      apiFetch<{ interviews: CalendarInterviewSummary[] }>(
        `/api/interviews${buildQuery({
          from: calendarRange!.from,
          to: calendarRange!.to,
          activeOnly: true,
          limit: 50,
        })}`
      ),
    enabled: Boolean(calendarRange),
  });

  const { data: appsData } = useQuery({
    queryKey: ["applications-for-interviews"],
    queryFn: () =>
      apiFetch<{ applications: ApplicationOption[] }>(
        "/api/applications?limit=50&status=ACTIVE"
      ),
    enabled: showForm && canScheduleInterviews,
  });

  const { data: assigneesData } = useQuery({
    queryKey: ["member-assignees"],
    queryFn: () =>
      apiFetch<{
        members: Array<{ id: string; firstName: string; lastName: string; role: string }>;
      }>("/api/members/assignees"),
    enabled: showForm && canScheduleInterviews,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CalendarInterviewInput>({
    resolver: zodResolver(calendarInterviewSchema),
    defaultValues: {
      applicationId: "",
      title: "",
      type: "VIDEO",
      scheduledAt: "",
      duration: 60,
      location: "",
      meetingUrl: "",
      notes: "",
      assigneeId: "",
    },
  });

  const {
    submitSchedule,
    openScheduleForm,
    closeScheduleForm,
    isSubmitting,
  } = useScheduleInterview(reset, {
    timezone,
    userId,
    organisationId,
    onScheduled: () => setShowForm(false),
  });

  function toggleScheduleForm() {
    if (showForm) {
      closeScheduleForm();
      setShowForm(false);
      return;
    }

    openScheduleForm();
    setShowForm(true);
  }

  const submitScheduleRef = useRef(submitSchedule);
  submitScheduleRef.current = submitSchedule;

  const submitScheduleForm = useMemo(
    () =>
      handleSubmit((data) => {
        submitScheduleRef.current(data);
      }),
    [handleSubmit]
  );

  const interviews = interviewsData?.interviews ?? [];
  const upcoming = scheduleSummary?.upcomingInterviews ?? [];
  const calendarDayKeys = getCalendarDayKeys(now, timezone);
  const todayKey = getLocalDateKey(now, timezone);

  function getInterviewsForDay(dateKey: string) {
    return interviews.filter((interview) =>
      isScheduledOnLocalDay(interview.scheduledAt, dateKey, timezone)
    );
  }

  function openInterview(
    interviewId: string,
    mode: InterviewDialogMode = "view"
  ) {
    setSelectedInterviewId(interviewId);
    setDialogMode(mode);
    setDialogOpen(true);
  }

  const isLoading = summaryLoading || interviewsLoading;

  if (isLoading) {
    return (
      <DashboardShell title="Calendar">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Calendar">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Interview Calendar</h1>
            <p className="mt-1 text-muted-foreground">
              {canScheduleInterviews
                ? "Schedule and manage upcoming interviews"
                : "View upcoming interviews"}
            </p>
          </div>
          <PermissionGate permission="SCHEDULE_INTERVIEWS">
            <Button onClick={toggleScheduleForm}>
              <Plus />
              Schedule interview
            </Button>
          </PermissionGate>
        </div>

        {canScheduleInterviews && showForm && (
          <Card className="surface-card">
            <CardHeader>
              <CardTitle>Schedule new interview</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={submitScheduleForm}
                className={cn(
                  "grid gap-4 sm:grid-cols-2",
                  isSubmitting && "pointer-events-none opacity-80"
                )}
              >
                <div className="space-y-2 sm:col-span-2">
                  <Label>Application *</Label>
                  <Select
                    value={watch("applicationId")}
                    onValueChange={(v) => setValue("applicationId", v)}
                  >
                    <SelectTrigger className={cn(errors.applicationId && "border-destructive")}>
                      <SelectValue placeholder="Select candidate application" />
                    </SelectTrigger>
                    <SelectContent>
                      {(appsData?.applications ?? []).map((app) => (
                        <SelectItem key={app.id} value={app.id}>
                          {app.candidate.firstName} {app.candidate.lastName} — {app.job.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input id="title" placeholder="Technical interview" {...register("title")} />
                </div>

                <div className="space-y-2">
                  <Label>Type *</Label>
                  <Select
                    value={watch("type")}
                    onValueChange={(v) => setValue("type", v as InterviewInput["type"])}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(INTERVIEW_TYPE_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="scheduledAt">Date & time *</Label>
                  <Input
                    id="scheduledAt"
                    type="datetime-local"
                    {...register("scheduledAt")}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min={15}
                    max={480}
                    {...register("duration", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input id="location" placeholder="Office / Address" {...register("location")} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="meetingUrl">Meeting URL</Label>
                  <Input id="meetingUrl" placeholder="https://..." {...register("meetingUrl")} />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label>Assign to team member</Label>
                  <Select
                    value={watch("assigneeId") || "none"}
                    onValueChange={(value) =>
                      setValue("assigneeId", value === "none" ? "" : value)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select interviewer or recruiter" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No assignee</SelectItem>
                      {(assigneesData?.members ?? []).map((member) => (
                        <SelectItem key={member.id} value={member.id}>
                          {member.firstName} {member.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea id="notes" rows={2} {...register("notes")} />
                </div>

                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="animate-spin" />}
                    Schedule
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      closeScheduleForm();
                      setShowForm(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="surface-card lg:col-span-2">
            <CardHeader>
              <CardTitle>
                {now.toLocaleString("en-GB", {
                  month: "long",
                  year: "numeric",
                  timeZone: timezone,
                })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="py-2 font-medium text-muted-foreground">{d}</div>
                ))}
                {calendarDayKeys.map((dateKey, i) => {
                  const dayInterviews = getInterviewsForDay(dateKey);
                  const isCurrentMonth = isCurrentMonthDay(dateKey, now, timezone);
                  const isToday = dateKey === todayKey;

                  return (
                    <div
                      key={i}
                      className={cn(
                        "min-h-[72px] rounded-lg border border-border/40 p-1",
                        !isCurrentMonth && "opacity-40",
                        isToday && "border-primary/50 bg-primary/5"
                      )}
                    >
                      <span className={cn("text-xs font-medium", isToday && "text-primary")}>
                        {Number(dateKey.split("-")[2])}
                      </span>
                      {dayInterviews.slice(0, 2).map((iv) => (
                        <InterviewEventButton
                          key={iv.id}
                          label={iv.application.candidate.firstName}
                          onClick={() => openInterview(iv.id)}
                        />
                      ))}
                      {dayInterviews.length > 2 && (
                        <button
                          type="button"
                          className="mt-0.5 w-full text-left text-[10px] text-muted-foreground hover:text-foreground"
                          onClick={() => openInterview(dayInterviews[2]!.id)}
                        >
                          +{dayInterviews.length - 2} more
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="surface-card">
            <CardHeader>
              <CardTitle>Upcoming</CardTitle>
              <CardDescription>{upcoming.length} scheduled</CardDescription>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <EmptyState
                  icon={CalendarIcon}
                  title="No upcoming interviews"
                  description="Schedule your first interview to begin using the calendar."
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  {upcoming.slice(0, 8).map((interview) => {
                    const Icon = TYPE_ICONS[interview.type] ?? Clock;
                    return (
                      <button
                        key={interview.id}
                        type="button"
                        onClick={() => openInterview(interview.id)}
                        className="w-full rounded-lg border border-border/60 p-3 text-left transition hover:border-primary/40 hover:bg-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <Icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">
                              {interview.application.candidate.firstName}{" "}
                              {interview.application.candidate.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {interview.application.job.title}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {INTERVIEW_TYPE_LABELS[interview.type] ?? interview.type}
                              {" · "}
                              {formatDate(interview.scheduledAt, {
                                weekday: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                timeZone: timezone,
                              })}
                            </p>
                            <Badge variant="outline" className="mt-1.5 text-[10px]">
                              {interview.status}
                            </Badge>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <InterviewDetailsDialog
        interviewId={selectedInterviewId}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        timezone={timezone}
        initialMode={dialogMode}
      />
    </DashboardShell>
  );
}

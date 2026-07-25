"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { interviewSchema, type InterviewInput } from "@/lib/validations";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const calendarInterviewSchema = interviewSchema.extend({
  scheduledAt: z.string().min(1, "Scheduled date is required"),
});

type CalendarInterviewInput = z.infer<typeof calendarInterviewSchema>;

interface Interview {
  id: string;
  title: string;
  type: string;
  status: string;
  scheduledAt: string;
  duration: number;
  location: string | null;
  meetingUrl: string | null;
  application: {
    candidate: { firstName: string; lastName: string };
    job: { title: string };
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
};

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString();

  const { data: interviewsData, isLoading } = useQuery({
    queryKey: ["interviews"],
    queryFn: () =>
      apiFetch<{ interviews: Interview[] }>(
        `/api/interviews${buildQuery({ from: monthStart, to: monthEnd, limit: 50 })}`
      ),
  });

  const { data: appsData } = useQuery({
    queryKey: ["applications-for-interviews"],
    queryFn: () =>
      apiFetch<{ applications: ApplicationOption[] }>(
        "/api/applications?limit=50&status=ACTIVE"
      ),
    enabled: showForm,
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
    },
  });

  const scheduleMutation = useMutation({
    mutationFn: (data: CalendarInterviewInput) => {
      const payload: InterviewInput = {
        ...data,
        scheduledAt: new Date(data.scheduledAt).toISOString(),
      };
      return apiFetch("/api/interviews", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast({ title: "Interview scheduled", variant: "success" });
      reset();
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to schedule", description: err.message, variant: "destructive" });
    },
  });

  const interviews = interviewsData?.interviews ?? [];
  const upcoming = interviews.filter(
    (i) => new Date(i.scheduledAt) >= now && !["CANCELLED", "COMPLETED"].includes(i.status)
  );

  const calendarDays = Array.from({ length: 35 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const day = new Date(start);
    day.setDate(i - start.getDay() + 1);
    return day;
  });

  function getInterviewsForDay(date: Date) {
    return interviews.filter((i) => {
      const d = new Date(i.scheduledAt);
      return (
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear()
      );
    });
  }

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
              Schedule and manage upcoming interviews
            </p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus />
            Schedule interview
          </Button>
        </div>

        {showForm && (
          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Schedule new interview</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit((data) => scheduleMutation.mutate(data))}
                className="grid gap-4 sm:grid-cols-2"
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
                      <SelectItem value="PHONE">Phone</SelectItem>
                      <SelectItem value="VIDEO">Video</SelectItem>
                      <SelectItem value="IN_PERSON">In person</SelectItem>
                      <SelectItem value="PANEL">Panel</SelectItem>
                      <SelectItem value="TECHNICAL">Technical</SelectItem>
                      <SelectItem value="BEHAVIOURAL">Behavioural</SelectItem>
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
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea id="notes" rows={2} {...register("notes")} />
                </div>

                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" disabled={scheduleMutation.isPending}>
                    {scheduleMutation.isPending && <Loader2 className="animate-spin" />}
                    Schedule
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="glass-card border-white/20 dark:border-gray-700/30 lg:col-span-2">
            <CardHeader>
              <CardTitle>
                {now.toLocaleString("en-GB", { month: "long", year: "numeric" })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="py-2 font-medium text-muted-foreground">{d}</div>
                ))}
                {calendarDays.map((day, i) => {
                  const dayInterviews = getInterviewsForDay(day);
                  const isCurrentMonth = day.getMonth() === now.getMonth();
                  const isToday =
                    day.toDateString() === now.toDateString();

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
                        {day.getDate()}
                      </span>
                      {dayInterviews.slice(0, 2).map((iv) => (
                        <div
                          key={iv.id}
                          className="mt-0.5 truncate rounded bg-primary/10 px-1 text-[10px] text-primary"
                        >
                          {iv.application.candidate.firstName}
                        </div>
                      ))}
                      {dayInterviews.length > 2 && (
                        <p className="text-[10px] text-muted-foreground">
                          +{dayInterviews.length - 2} more
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Upcoming</CardTitle>
              <CardDescription>{upcoming.length} scheduled</CardDescription>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <EmptyState
                  icon={CalendarIcon}
                  title="No upcoming interviews"
                  description="Schedule your first interview to get started."
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  {upcoming.slice(0, 8).map((interview) => {
                    const Icon = TYPE_ICONS[interview.type] ?? Clock;
                    return (
                      <div
                        key={interview.id}
                        className="rounded-lg border border-border/60 p-3"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <Icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{interview.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {interview.application.candidate.firstName}{" "}
                              {interview.application.candidate.lastName}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatDate(interview.scheduledAt, {
                                weekday: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}{" "}
                              · {interview.duration}min
                            </p>
                            <Badge variant="outline" className="mt-1.5 text-[10px]">
                              {interview.status}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}

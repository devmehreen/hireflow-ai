"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ScoreBadge } from "@/components/shared/score-badge";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { apiFetch } from "@/lib/api/client";
import { formatDate, formatRelativeTime, getInitials, pipelineStageLabel } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface CandidateDetail {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  linkedIn: string | null;
  summary: string | null;
  skills: string[];
  languages: string[];
  certifications: string[];
  employmentHistory: unknown;
  education: unknown;
  tags: string[];
  source: string | null;
  createdAt: string;
  applications: Array<{
    id: string;
    stage: string;
    aiScore: number | null;
    aiAnalysis: unknown;
    job: { id: string; title: string; status: string };
  }>;
  notes: Array<{
    id: string;
    content: string;
    isPrivate: boolean;
    createdAt: string;
    author: { firstName: string; lastName: string };
  }>;
}

export default function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [noteContent, setNoteContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["candidate", id],
    queryFn: () => apiFetch<{ candidate: CandidateDetail }>(`/api/candidates/${id}`),
  });

  const noteMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/notes", {
        method: "POST",
        body: JSON.stringify({
          candidateId: id,
          content: noteContent,
          isPrivate,
          mentions: [],
        }),
      }),
    onSuccess: () => {
      toast({ title: "Note added", variant: "success" });
      setNoteContent("");
      queryClient.invalidateQueries({ queryKey: ["candidate", id] });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add note", description: err.message, variant: "destructive" });
    },
  });

  const candidate = data?.candidate;
  const latestApp = candidate?.applications[0];
  const aiRaw = latestApp?.aiAnalysis;
  const aiText =
    typeof aiRaw === "string"
      ? aiRaw
      : aiRaw && typeof aiRaw === "object" && "summary" in aiRaw
        ? String((aiRaw as { summary: string }).summary)
        : aiRaw
          ? JSON.stringify(aiRaw, null, 2)
          : null;

  if (isLoading) {
    return (
      <DashboardShell title="Candidate">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  if (!candidate) {
    return (
      <DashboardShell title="Candidate">
        <EmptyState
          icon={Briefcase}
          title="Candidate not found"
          description="This profile may have been removed."
          action={{ label: "Back to candidates", href: "/candidates" }}
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={`${candidate.firstName} ${candidate.lastName}`}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 ring-2 ring-primary/20">
              <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
                {getInitials(candidate.firstName, candidate.lastName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {candidate.firstName} {candidate.lastName}
              </h1>
              <div className="mt-1 flex flex-wrap gap-3 text-sm text-muted-foreground">
                {candidate.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    {candidate.email}
                  </span>
                )}
                {(candidate.city || candidate.country) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {[candidate.city, candidate.country].filter(Boolean).join(", ")}
                  </span>
                )}
              </div>
              {candidate.source && (
                <Badge variant="outline" className="mt-2">
                  Source: {candidate.source}
                </Badge>
              )}
            </div>
          </div>
          {latestApp?.aiScore != null && (
            <ScoreBadge score={latestApp.aiScore} className="text-base px-3 py-1" />
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {aiText && (
              <Card className="glass-card border-primary/20 dark:border-gray-700/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    AI Analysis
                  </CardTitle>
                  <CardDescription>
                    Automated screening insights from HireFlow AI
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {aiText}
                  </p>
                </CardContent>
              </Card>
            )}

            {candidate.summary && (
              <Card className="glass-card border-white/20 dark:border-gray-700/30">
                <CardHeader>
                  <CardTitle>Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {candidate.summary}
                  </p>
                </CardContent>
              </Card>
            )}

            {candidate.skills.length > 0 && (
              <Card className="glass-card border-white/20 dark:border-gray-700/30">
                <CardHeader>
                  <CardTitle>Skills</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {candidate.skills.map((skill) => (
                      <Badge key={skill} variant="secondary">{skill}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="glass-card border-white/20 dark:border-gray-700/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Notes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
                  <div className="space-y-2">
                    <Label htmlFor="note">Add a note</Label>
                    <Textarea
                      id="note"
                      placeholder="Share feedback with your team..."
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Switch
                        id="private"
                        checked={isPrivate}
                        onCheckedChange={setIsPrivate}
                      />
                      <Label htmlFor="private" className="text-sm font-normal">
                        Private note
                      </Label>
                    </div>
                    <Button
                      size="sm"
                      disabled={!noteContent.trim() || noteMutation.isPending}
                      onClick={() => noteMutation.mutate()}
                    >
                      {noteMutation.isPending && <Loader2 className="animate-spin" />}
                      Add note
                    </Button>
                  </div>
                </div>

                <Separator />

                {candidate.notes.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No notes yet
                  </p>
                ) : (
                  <div className="space-y-4">
                    {candidate.notes.map((note) => (
                      <div key={note.id} className="rounded-lg border border-border/40 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            {note.author.firstName} {note.author.lastName}
                          </p>
                          <div className="flex items-center gap-2">
                            {note.isPrivate && (
                              <Badge variant="outline" className="text-[10px]">Private</Badge>
                            )}
                            <time className="text-xs text-muted-foreground">
                              {formatRelativeTime(note.createdAt)}
                            </time>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">{note.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="glass-card border-white/20 dark:border-gray-700/30">
              <CardHeader>
                <CardTitle>Applications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {candidate.applications.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No applications</p>
                ) : (
                  candidate.applications.map((app) => (
                    <Link
                      key={app.id}
                      href={`/jobs/${app.job.id}`}
                      className="block rounded-lg border border-border/60 p-3 transition-colors hover:bg-muted/30"
                    >
                      <p className="font-medium text-sm">{app.job.title}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {pipelineStageLabel(app.stage)}
                        </Badge>
                        {app.aiScore != null && (
                          <ScoreBadge score={app.aiScore} showLabel={false} className="text-[10px]" />
                        )}
                      </div>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            {(candidate.languages.length > 0 || candidate.certifications.length > 0) && (
              <Card className="glass-card border-white/20 dark:border-gray-700/30">
                <CardHeader>
                  <CardTitle>Experience & credentials</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {candidate.languages.length > 0 && (
                    <div>
                      <p className="mb-2 text-muted-foreground">Languages</p>
                      <div className="flex flex-wrap gap-1.5">
                        {candidate.languages.map((l) => (
                          <Badge key={l} variant="outline">{l}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {candidate.certifications.length > 0 && (
                    <div>
                      <p className="mb-2 text-muted-foreground">Certifications</p>
                      <div className="flex flex-wrap gap-1.5">
                        {candidate.certifications.map((c) => (
                          <Badge key={c} variant="secondary">{c}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <Card className="glass-card border-white/20 dark:border-gray-700/30">
              <CardContent className="p-4 text-sm text-muted-foreground">
                Added {formatDate(candidate.createdAt)}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

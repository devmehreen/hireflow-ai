"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CandidateStage } from "@prisma/client";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { StageBadge } from "@/components/candidates/stage-badge";
import { DeleteCandidateDialog } from "@/components/candidates/delete-candidate-dialog";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ScoreBadge } from "@/components/shared/score-badge";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api/client";
import {
  formatDate,
  formatRelativeTime,
  getInitials,
  pipelineStageLabel,
} from "@/lib/utils";
import {
  candidateFullName,
  formatLocation,
  CANDIDATE_STAGES,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import { toast } from "@/hooks/use-toast";

export default function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [noteContent, setNoteContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["candidate", id],
    queryFn: () =>
      apiFetch<{ candidate: CandidateWithMeta & {
        notes: Array<{
          id: string;
          content: string;
          isPrivate: boolean;
          createdAt: string;
          author: { firstName: string; lastName: string };
        }>;
        applications: Array<{
          id: string;
          stage: string;
          aiScore: number | null;
          aiAnalysis: unknown;
          job: { id: string; title: string; status: string };
        }>;
      } }>(`/api/candidates/${id}`),
  });

  const stageMutation = useMutation({
    mutationFn: (stage: CandidateStage) =>
      apiFetch(`/api/candidates/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ currentStage: stage }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      toast({ title: "Stage updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update stage", description: err.message, variant: "destructive" });
    },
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
  const latestApp = candidate?.applications?.[0];
  const cvDoc = candidate?.documents?.[0];
  const fullName = candidate ? candidateFullName(candidate) : "";

  if (isLoading) {
    return (
      <DashboardShell title="Candidate">
        <LoadingSkeleton showCharts={false} />
      </DashboardShell>
    );
  }

  if (isError || !candidate) {
    return (
      <DashboardShell title="Candidate">
        <EmptyState
          icon={Briefcase}
          title="Candidate not found"
          description="This profile may have been removed or you do not have access."
          action={{ label: "Back to candidates", href: "/candidates" }}
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={fullName}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" asChild className="mt-1 shrink-0">
              <Link href="/candidates" aria-label="Back to candidates">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <Avatar className="h-16 w-16 ring-2 ring-primary/20">
              <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
                {getInitials(candidate.firstName, candidate.lastName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="page-heading">{fullName}</h1>
              <p className="mt-1 text-muted-foreground">
                {candidate.appliedRole ?? "No applied role"}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Change hiring stage"
                      disabled={stageMutation.isPending}
                      className="rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                    >
                      <StageBadge stage={candidate.currentStage} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {CANDIDATE_STAGES.map((stage) => (
                      <DropdownMenuItem
                        key={stage}
                        disabled={
                          stage === candidate.currentStage || stageMutation.isPending
                        }
                        onClick={() => stageMutation.mutate(stage)}
                      >
                        {pipelineStageLabel(stage)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                {candidate.source && (
                  <Badge variant="outline">Source: {candidate.source}</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {latestApp?.aiScore != null && (
              <ScoreBadge score={latestApp.aiScore} className="px-3 py-1 text-base" />
            )}
            <Button variant="outline" size="sm" asChild>
              <Link href={`/candidates/${id}/edit`}>
                <Pencil className="h-4 w-4" />
                Edit
              </Link>
            </Button>
            <DeleteCandidateDialog
              candidateId={id}
              candidateName={fullName}
              trigger={
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              }
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Contact & role</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
                {candidate.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <a href={`mailto:${candidate.email}`} className="hover:underline">
                      {candidate.email}
                    </a>
                  </div>
                )}
                {candidate.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    {candidate.phone}
                  </div>
                )}
                {formatLocation(candidate) && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    {formatLocation(candidate)}
                  </div>
                )}
                {candidate.currentJobTitle && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                    {candidate.currentJobTitle}
                  </div>
                )}
                {candidate.company && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    {candidate.company}
                  </div>
                )}
                {candidate.yearsOfExperience != null && (
                  <div className="text-muted-foreground">
                    {candidate.yearsOfExperience} years experience
                  </div>
                )}
                {candidate.employmentType && (
                  <div className="text-muted-foreground">{candidate.employmentType}</div>
                )}
                {candidate.salaryExpectation && (
                  <div className="text-muted-foreground">
                    Salary: {candidate.salaryExpectation}
                  </div>
                )}
              </CardContent>
            </Card>

            {candidate.summary && (
              <Card className="surface-card">
                <CardHeader>
                  <CardTitle>Professional summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {candidate.summary}
                  </p>
                </CardContent>
              </Card>
            )}

            {candidate.recruiterNotes && (
              <Card className="surface-card">
                <CardHeader>
                  <CardTitle>Recruiter notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {candidate.recruiterNotes}
                  </p>
                </CardContent>
              </Card>
            )}

            {candidate.skills.length > 0 && (
              <Card className="surface-card">
                <CardHeader>
                  <CardTitle>Skills</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {candidate.skills.map((skill) => (
                      <Badge key={skill} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="surface-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Team notes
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

                {!candidate.notes?.length ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No team notes yet
                  </p>
                ) : (
                  <div className="space-y-4">
                    {candidate.notes.map((note) => (
                      <div key={note.id} className="rounded-lg border border-border/40 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            {note.author.firstName} {note.author.lastName}
                          </p>
                          <time className="text-xs text-muted-foreground">
                            {formatRelativeTime(note.createdAt)}
                          </time>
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
            {cvDoc && (
              <Card className="surface-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    CV
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="mb-3 text-sm text-muted-foreground">{cvDoc.fileName}</p>
                  {cvDoc.storageUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={cvDoc.storageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View CV
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Applications</CardTitle>
                <CardDescription>Job-specific pipeline entries</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!candidate.applications?.length ? (
                  <p className="text-sm text-muted-foreground">No job applications</p>
                ) : (
                  candidate.applications.map((app) => (
                    <Link
                      key={app.id}
                      href={`/jobs/${app.job.id}`}
                      className="block rounded-lg border border-border/60 p-3 transition-colors hover:bg-muted/30"
                    >
                      <p className="text-sm font-medium">{app.job.title}</p>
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

            <Card className="surface-card">
              <CardContent className="space-y-1 p-4 text-sm text-muted-foreground">
                <p>Added {formatDate(candidate.createdAt)}</p>
                <p>Updated {formatDate(candidate.updatedAt)}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CandidateStage } from "@prisma/client";
import {
  Briefcase,
  Building2,
  ExternalLink,
  FileText,
  Github,
  Globe,
  Loader2,
  Linkedin,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { CopyButton, isGitHubUrl } from "@/components/candidates/copy-button";
import { CandidateProfileBackNav } from "@/components/candidates/candidate-profile-back-nav";
import { TeamNoteCard } from "@/components/candidates/team-note-card";
import { CandidateProfileSkeleton } from "@/components/candidates/candidate-profile-skeleton";
import { CandidateStageDisplay } from "@/components/candidates/candidate-stage-display";
import { StageBadge } from "@/components/candidates/stage-badge";
import { LinkCandidateToJobDialog } from "@/components/candidates/link-candidate-to-job-dialog";
import { DeleteCandidateDialog } from "@/components/candidates/delete-candidate-dialog";
import { CandidateJobMatchPanel } from "@/components/candidates/candidate-job-match-panel";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ScoreBadge } from "@/components/shared/score-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PermissionGate } from "@/components/auth/permission-gate";
import { usePermissions } from "@/hooks/use-permissions";
import { apiFetch, ApiError } from "@/lib/api/client";
import {
  formatDate,
  getInitials,
  pipelineStageLabel,
} from "@/lib/utils";
import { APPLICATION_STAGES } from "@/features/applications/types";
import {
  candidateFullName,
  formatLocation,
  CANDIDATE_STAGES,
  type CandidateWithMeta,
} from "@/features/candidates/types";
import { formatJobMatchLevel } from "@/features/candidates/job-match-labels";
import { getScoreColour } from "@/lib/score-colours";
import { getCandidateApplicationDisplay, getApplicationCount } from "@/features/candidates/candidate-application-display";
import { formatCandidateExperience } from "@/features/candidates/years-of-experience";
import { toast } from "@/hooks/use-toast";
import { parseAssistantReturnContext } from "@/features/assistant/assistant-navigation";

export default function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const assistantReturnContext = parseAssistantReturnContext(searchParams);
  const { data: session } = useSession();
  const { can } = usePermissions();
  const canManagePipeline = can("MANAGE_PIPELINE");
  const canManageCandidates = can("MANAGE_CANDIDATES");
  const canDeleteCandidates = can("DELETE_CANDIDATES");
  const queryClient = useQueryClient();
  const [noteContent, setNoteContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [mentionUserId, setMentionUserId] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["candidate", id],
    queryFn: () =>
      apiFetch<{ candidate: CandidateWithMeta & {
        notes: Array<{
          id: string;
          content: string;
          mentions?: string[];
          mentionUsers?: Array<{ userId: string; name: string }>;
          isPrivate: boolean;
          createdAt: string;
          updatedAt: string;
          author: { id: string; firstName: string; lastName: string };
        }>;
        applications: Array<{
          id: string;
          stage: string;
          aiScore: number | null;
          jobMatchScore?: number | null;
          jobMatchRecommendation?: string | null;
          appliedAt: string;
          aiAnalysis: unknown;
          job: { id: string; title: string; status: string };
        }>;
        legacyJobMatch?: {
          id: string;
          title: string;
          status: string;
        } | null;
      } }>(`/api/candidates/${id}`),
  });

  const { data: assigneesData } = useQuery({
    queryKey: ["member-assignees"],
    queryFn: () =>
      apiFetch<{
        members: Array<{ id: string; firstName: string; lastName: string }>;
      }>("/api/members/assignees"),
    enabled: canManageCandidates,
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

  const applicationStageMutation = useMutation({
    mutationFn: ({
      applicationId,
      stage,
    }: {
      applicationId: string;
      stage: string;
    }) =>
      apiFetch(`/api/applications/${applicationId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["job-applications"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["job"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["candidate-stats"] });
      toast({ title: "Application stage updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to update application stage",
        description: err.message,
        variant: "destructive",
      });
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
          mentions: !isPrivate && mentionUserId ? [mentionUserId] : [],
        }),
      }),
    onSuccess: () => {
      toast({ title: "Note added", variant: "success" });
      setNoteContent("");
      setIsPrivate(false);
      setMentionUserId("");
      queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add note", description: err.message, variant: "destructive" });
    },
  });

  const candidate = data?.candidate;

  useEffect(() => {
    const section = searchParams.get("section");
    const noteId = searchParams.get("noteId");

    if (section !== "notes" || !noteId || !candidate) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const noteElement = document.getElementById(`team-note-${noteId}`);
      const sectionElement = document.getElementById("team-notes");

      sectionElement?.scrollIntoView({ behavior: "smooth", block: "start" });
      noteElement?.scrollIntoView({ behavior: "smooth", block: "center" });
      noteElement?.classList.add("ring-2", "ring-primary/40", "ring-offset-2");
    });

    return () => window.cancelAnimationFrame(frame);
  }, [candidate, searchParams]);
  const cvDoc = candidate?.documents?.[0];
  const fullName = candidate ? candidateFullName(candidate) : "";
  const applicationDisplay = candidate
    ? getCandidateApplicationDisplay(candidate)
    : null;
  const applicationCount = candidate ? getApplicationCount(candidate) : 0;
  const hasApplications = applicationCount > 0;
  const appliedJobIds = candidate?.applications?.map((app) => app.job.id) ?? [];
  const primaryApplicationJobTitle = candidate?.applications?.[0]?.job.title;

  if (isLoading) {
    return (
      <DashboardShell title="Candidate">
        <CandidateProfileSkeleton />
      </DashboardShell>
    );
  }

  if (isError || !candidate) {
    const apiError = error instanceof ApiError ? error : null;
    const isNotFound = apiError?.status === 404;
    const isForbidden = apiError?.status === 403;
    const isServerError = apiError != null && apiError.status >= 500;

    return (
      <DashboardShell title="Candidate">
        <EmptyState
          icon={Briefcase}
          title={
            isNotFound
              ? "Candidate not found"
              : isForbidden
                ? "Access denied"
                : isServerError
                  ? "Unable to load candidate"
                  : "Candidate not found"
          }
          description={
            isNotFound || isForbidden
              ? "This profile may have been removed or you do not have access."
              : isServerError
                ? "Something went wrong while loading this profile. Please try again."
                : "This profile could not be loaded."
          }
          action={{ label: "Back to candidates", href: "/candidates" }}
        />
        {isServerError && (
          <div className="mt-4 flex justify-center">
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={fullName}>
      <div className="space-y-6 overflow-x-hidden">
        {/* Profile header */}
        <div className="surface-card overflow-hidden rounded-2xl border border-border/60 shadow-soft">
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-5">
                <CandidateProfileBackNav returnContext={assistantReturnContext} />
                <Avatar className="h-20 w-20 ring-2 ring-primary/20 shadow-soft">
                  <AvatarFallback className="bg-primary/10 text-xl font-bold text-primary">
                    {getInitials(candidate.firstName, candidate.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-1">
                  <h1 className="page-heading">{fullName}</h1>
                  {applicationDisplay?.secondary ? (
                    <p className="text-sm text-muted-foreground">{applicationDisplay.secondary}</p>
                  ) : null}
                  {candidate.currentJobTitle && (
                    <p className="text-sm text-muted-foreground">{candidate.currentJobTitle}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {hasApplications && canManagePipeline ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label="Change hiring stage"
                            disabled={stageMutation.isPending}
                            className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          >
                            <CandidateStageDisplay candidate={candidate} />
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
                    ) : (
                      <CandidateStageDisplay candidate={candidate} />
                    )}
                    {candidate.source && (
                      <Badge variant="outline">Source: {candidate.source}</Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 sm:justify-end">
                <PermissionGate permission="MANAGE_CANDIDATES">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/candidates/${id}/edit`}>
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Link>
                  </Button>
                </PermissionGate>
                <PermissionGate permission="DELETE_CANDIDATES">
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
                </PermissionGate>
              </div>
            </div>

            {(candidate.email ||
              candidate.phone ||
              candidate.linkedIn ||
              candidate.portfolio) && (
              <div className="flex flex-wrap gap-x-6 gap-y-3 border-t border-border/40 pt-5 text-sm">
                {candidate.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <a href={`mailto:${candidate.email}`} className="hover:underline">
                      {candidate.email}
                    </a>
                    <CopyButton value={candidate.email} label="Email" />
                  </div>
                )}
                {candidate.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span>{candidate.phone}</span>
                    <CopyButton value={candidate.phone} label="Phone" />
                  </div>
                )}
                {candidate.linkedIn && (
                  <a
                    href={
                      candidate.linkedIn.startsWith("http")
                        ? candidate.linkedIn
                        : `https://${candidate.linkedIn}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                  >
                    <Linkedin className="h-4 w-4" aria-hidden />
                    LinkedIn
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
                {candidate.portfolio && (
                  <a
                    href={
                      candidate.portfolio.startsWith("http")
                        ? candidate.portfolio
                        : `https://${candidate.portfolio}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-primary hover:underline"
                  >
                    {isGitHubUrl(candidate.portfolio) ? (
                      <Github className="h-4 w-4" aria-hidden />
                    ) : (
                      <Globe className="h-4 w-4" aria-hidden />
                    )}
                    {isGitHubUrl(candidate.portfolio) ? "GitHub" : "Portfolio"}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid min-w-0 gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Contact & role</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
                {candidate.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <a href={`mailto:${candidate.email}`} className="min-w-0 truncate hover:underline">
                      {candidate.email}
                    </a>
                    <CopyButton value={candidate.email} label="Email" />
                  </div>
                )}
                {candidate.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 truncate">{candidate.phone}</span>
                    <CopyButton value={candidate.phone} label="Phone" />
                  </div>
                )}
                {candidate.linkedIn && (
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Linkedin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <a
                      href={
                        candidate.linkedIn.startsWith("http")
                          ? candidate.linkedIn
                          : `https://${candidate.linkedIn}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 truncate text-primary hover:underline"
                    >
                      LinkedIn profile
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                    </a>
                  </div>
                )}
                {candidate.portfolio && (
                  <div className="flex items-center gap-2 sm:col-span-2">
                    {isGitHubUrl(candidate.portfolio) ? (
                      <Github className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    ) : (
                      <Globe className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                    <a
                      href={
                        candidate.portfolio.startsWith("http")
                          ? candidate.portfolio
                          : `https://${candidate.portfolio}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 truncate text-primary hover:underline"
                    >
                      {isGitHubUrl(candidate.portfolio) ? "GitHub profile" : "Portfolio"}
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                    </a>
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
                <div className="text-muted-foreground">
                  {formatCandidateExperience(candidate.yearsOfExperience)}
                </div>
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

            {(candidate.skills ?? []).length > 0 && (
              <Card className="surface-card">
                <CardHeader>
                  <CardTitle>Skills</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {(candidate.skills ?? []).map((skill) => (
                      <Badge
                        key={skill}
                        variant="secondary"
                        className="whitespace-nowrap px-2.5 py-0.5 text-xs font-normal"
                      >
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <CandidateJobMatchPanel
              candidateId={id}
              candidateName={fullName}
              candidateEmail={candidate.email}
              candidateRole={primaryApplicationJobTitle ?? undefined}
            />

            <Card className="surface-card" id="team-notes" aria-labelledby="team-notes-heading">
              <CardHeader>
                <CardTitle id="team-notes-heading" className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" aria-hidden />
                  Team notes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <PermissionGate permission="MANAGE_CANDIDATES">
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
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Switch
                            id="private"
                            checked={isPrivate}
                            onCheckedChange={(checked) => {
                              setIsPrivate(checked);
                              if (checked) setMentionUserId("");
                            }}
                          />
                          <Label htmlFor="private" className="text-sm font-normal">
                            Private note
                          </Label>
                        </div>
                        {!isPrivate && (
                          <div className="flex min-w-[12rem] flex-1 items-center gap-2">
                            <Label htmlFor="mention-member" className="sr-only">
                              Mention teammate
                            </Label>
                            <Select
                              value={mentionUserId || "none"}
                              onValueChange={(value) =>
                                setMentionUserId(value === "none" ? "" : value)
                              }
                            >
                              <SelectTrigger id="mention-member" className="h-9">
                                <SelectValue placeholder="Mention teammate (optional)" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">No mention</SelectItem>
                                {(assigneesData?.members ?? [])
                                  .filter((member) => member.id !== session?.user?.id)
                                  .map((member) => (
                                    <SelectItem key={member.id} value={member.id}>
                                      {member.firstName} {member.lastName}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        className="h-9 min-w-[6.5rem] shrink-0"
                        disabled={!noteContent.trim() || noteMutation.isPending}
                        aria-busy={noteMutation.isPending}
                        onClick={() => noteMutation.mutate()}
                      >
                        {noteMutation.isPending && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        )}
                        Add note
                      </Button>
                    </div>
                  </div>
                </PermissionGate>

                <Separator />

                {!candidate.notes?.length ? (
                  <EmptyState
                    icon={MessageSquare}
                    title="No team notes yet"
                    description="Add a shared note for your team or mark it private for your eyes only."
                    compact
                    className="py-8"
                  />
                ) : (
                  <div className="space-y-4">
                    {candidate.notes.map((note) => (
                      <TeamNoteCard
                        key={note.id}
                        note={note}
                        candidateId={id}
                        currentUserId={session?.user?.id}
                        mentionMembers={assigneesData?.members}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="min-w-0 space-y-6">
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

            <Card className="surface-card" id="applications">
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div>
                  <CardTitle>Applications</CardTitle>
                  <CardDescription>Job-specific pipeline entries and role match scores</CardDescription>
                </div>
                <PermissionGate permission="MANAGE_CANDIDATES">
                  <LinkCandidateToJobDialog
                    candidateId={id}
                    candidateName={fullName}
                    appliedJobIds={appliedJobIds}
                  />
                </PermissionGate>
              </CardHeader>
              <CardContent className="space-y-3">
                {!candidate.applications?.length ? (
                  <div className="space-y-3">
                    <EmptyState
                      icon={Briefcase}
                      title="No applications yet"
                      description={
                        candidate.appliedRole?.trim()
                          ? `${applicationDisplay?.secondary ?? `Legacy role: ${candidate.appliedRole.trim()}`}. Link this candidate to a job to track applications.`
                          : "This candidate is in the talent pool and has not been linked to any open roles."
                      }
                      compact
                      className="border-0 bg-transparent py-6"
                    />
                    {candidate.legacyJobMatch ? (
                      <div className="flex justify-center">
                        <PermissionGate permission="MANAGE_CANDIDATES">
                          <LinkCandidateToJobDialog
                            candidateId={id}
                            candidateName={fullName}
                            appliedJobIds={appliedJobIds}
                            preferredJobId={candidate.legacyJobMatch.id}
                            trigger={
                              <Button type="button" variant="outline" size="sm">
                                Link to matching job: {candidate.legacyJobMatch.title}
                              </Button>
                            }
                          />
                        </PermissionGate>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  candidate.applications.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-lg border border-border/60 p-3"
                    >
                      <Link
                        href={`/jobs/${app.job.id}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {app.job.title}
                      </Link>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Change stage for ${app.job.title}`}
                              disabled={applicationStageMutation.isPending}
                              className="rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                            >
                              <StageBadge stage={app.stage} className="text-[10px]" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {APPLICATION_STAGES.map((stage) => (
                              <DropdownMenuItem
                                key={stage}
                                disabled={app.stage === stage}
                                onClick={() =>
                                  applicationStageMutation.mutate({
                                    applicationId: app.id,
                                    stage,
                                  })
                                }
                              >
                                {pipelineStageLabel(stage)}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                        {app.jobMatchScore != null ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                              Match for this role
                            </span>
                            <ScoreBadge
                              score={app.jobMatchScore}
                              showLabel={false}
                              className="text-[10px]"
                            />
                            <span className="text-[10px] text-muted-foreground">
                              {getScoreColour(app.jobMatchScore).label}
                            </span>
                            {app.jobMatchRecommendation && (
                              <Badge variant="secondary" className="text-[10px]">
                                {formatJobMatchLevel(app.jobMatchRecommendation)}
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <ScoreBadge score={null} className="text-[10px]" />
                        )}
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Applied {formatDate(app.appliedAt)}
                        {candidate.source ? ` · ${candidate.source}` : ""}
                      </p>
                    </div>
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

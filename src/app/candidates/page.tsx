"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useDropzone } from "react-dropzone";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Search,
  Sparkles,
  Upload,
  UserCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { apiFetch, buildQuery } from "@/lib/api/client";
import { formatDate, getInitials } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  skills: string[];
  tags: string[];
  source: string | null;
  createdAt: string;
  _count: { applications: number; documents: number };
}

interface SearchResult extends Candidate {
  relevanceScore?: number;
  reason?: string;
}

export default function CandidatesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [nlQuery, setNlQuery] = useState("");
  const [nlResults, setNlResults] = useState<SearchResult[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["candidates", search],
    queryFn: () =>
      apiFetch<{ candidates: Candidate[]; pagination: { total: number } }>(
        `/api/candidates${buildQuery({ search: search || undefined, limit: 50 })}`
      ),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/candidates", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Upload failed");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "CV uploaded", description: "Candidate profile created from CV.", variant: "success" });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
    },
    onError: (err: Error) => {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    },
  });

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles[0]) uploadMutation.mutate(acceptedFiles[0]);
    },
    [uploadMutation]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    },
    maxFiles: 1,
    disabled: uploadMutation.isPending,
  });

  async function handleNaturalLanguageSearch(e: React.FormEvent) {
    e.preventDefault();
    if (nlQuery.length < 3) return;

    setIsSearching(true);
    try {
      const result = await apiFetch<{ results: SearchResult[] }>(
        "/api/candidates/search",
        {
          method: "POST",
          body: JSON.stringify({ query: nlQuery }),
        }
      );
      setNlResults(result.results);
    } catch (err) {
      toast({
        title: "Search failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  }

  const displayCandidates: Array<Candidate | SearchResult> = nlResults ?? data?.candidates ?? [];

  return (
    <DashboardShell title="Candidates">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Candidates</h1>
          <p className="mt-1 text-muted-foreground">
            Search, upload, and manage your talent pool
          </p>
        </div>

        <Card className="glass-card border-white/20 dark:border-gray-700/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI-powered search
            </CardTitle>
            <CardDescription>
              Describe who you&apos;re looking for in natural language
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleNaturalLanguageSearch} className="flex gap-2">
              <Input
                placeholder='e.g. "Senior React developer with fintech experience in London"'
                value={nlQuery}
                onChange={(e) => setNlQuery(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" disabled={isSearching || nlQuery.length < 3}>
                {isSearching ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Search />
                )}
                Search
              </Button>
              {nlResults && (
                <Button type="button" variant="outline" onClick={() => setNlResults(null)}>
                  Clear
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        <div
          {...getRootProps()}
          className={cn(
            "glass-card cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors",
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-border/60 hover:border-primary/40 hover:bg-muted/20"
          )}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-3">
            {uploadMutation.isPending ? (
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
            ) : (
              <Upload className="h-10 w-10 text-muted-foreground" />
            )}
            <div>
              <p className="font-medium">
                {isDragActive ? "Drop CV here" : "Upload candidate CV"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Drag & drop PDF or Word documents — AI will parse and create a profile
              </p>
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by name, email, or skill..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setNlResults(null);
            }}
            className="pl-9"
          />
        </div>

        {isLoading && !nlResults ? (
          <LoadingSkeleton showCharts={false} showStats={false} />
        ) : displayCandidates.length === 0 ? (
          <EmptyState
            icon={UserCircle}
            title="No candidates found"
            description="Upload a CV or adjust your search criteria."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {displayCandidates.map((candidate) => (
              <Link key={candidate.id} href={`/candidates/${candidate.id}`}>
                <Card className="glass-card h-full border-white/20 transition-all hover:border-primary/30 hover:shadow-lg dark:border-gray-700/30">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      <Avatar className="h-11 w-11 ring-2 ring-primary/10">
                        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                          {getInitials(candidate.firstName, candidate.lastName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {candidate.firstName} {candidate.lastName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {candidate.email ?? "No email"}
                        </p>
                      </div>
                    </div>

                    {"reason" in candidate && candidate.reason && (
                      <p className="mt-3 text-xs text-primary">{candidate.reason}</p>
                    )}

                    {candidate.skills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {candidate.skills.slice(0, 4).map((skill) => (
                          <Badge key={skill} variant="secondary" className="text-[10px]">
                            {skill}
                          </Badge>
                        ))}
                        {candidate.skills.length > 4 && (
                          <Badge variant="outline" className="text-[10px]">
                            +{candidate.skills.length - 4}
                          </Badge>
                        )}
                      </div>
                    )}

                    {"_count" in candidate && candidate._count && (
                      <p className="mt-3 text-xs text-muted-foreground">
                        {candidate._count.applications} application{candidate._count.applications !== 1 ? "s" : ""} ·{" "}
                        Added {formatDate(candidate.createdAt)}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

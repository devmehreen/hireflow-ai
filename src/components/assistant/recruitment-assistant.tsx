"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowUpRight,
  Bot,
  Loader2,
  SendHorizontal,
  Sparkles,
  User,
} from "lucide-react";
import { AssistantCandidateCardView } from "@/components/assistant/assistant-candidate-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  appendAssistantReturnToCandidateHref,
  createConversationId,
  isValidConversationId,
} from "@/features/assistant/assistant-navigation";
import {
  loadAssistantConversation,
  saveAssistantConversation,
  type AssistantConversationTurn,
} from "@/features/assistant/conversation-storage";
import { apiFetch } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type {
  AssistantAction,
  AssistantChatMessage,
  AssistantChatResponse,
  AssistantSource,
} from "@/features/assistant/types";

const SUGGESTED_PROMPTS = [
  "Who is our strongest React developer?",
  "Who has AWS experience?",
  "Which candidates are best for backend roles?",
  "Show candidates with Python and SQL.",
  "Who interviewed well but wasn't hired?",
  "Which candidates have over 5 years' experience?",
  "Who has the highest AI match score?",
  "Which candidates have interview feedback mentioning leadership?",
  "Find candidates suitable for a DevOps role.",
  "Which previous applicants should we reconsider?",
] as const;

type ChatTurn = AssistantConversationTurn;

type AssistantApiResponse = AssistantChatResponse & {
  hasData: boolean;
  candidateCount?: number;
  jobCount?: number;
};

function renderAnswer(text: string) {
  return text.split("\n").map((line, index, lines) => (
    <span key={`${index}-${line.slice(0, 12)}`}>
      {line}
      {index < lines.length - 1 && <br />}
    </span>
  ));
}

export function RecruitmentAssistant() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();

  const userId = session?.user?.id ?? "";
  const organisationId = session?.user?.organisationId ?? "";

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [orgEmpty, setOrgEmpty] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollTopRef = useRef(0);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const skipAutoScrollRef = useRef(false);

  const persistConversation = useCallback(
    (nextMessages: ChatTurn[], scrollTop = scrollTopRef.current) => {
      if (!userId || !organisationId || !conversationId) return;

      saveAssistantConversation({
        id: conversationId,
        userId,
        organisationId,
        messages: nextMessages,
        scrollTop,
        updatedAt: Date.now(),
      });
    },
    [conversationId, organisationId, userId]
  );

  const persistScrollPosition = useCallback(() => {
    if (!scrollRef.current) return;
    scrollTopRef.current = scrollRef.current.scrollTop;
    persistConversation(messages, scrollTopRef.current);
  }, [messages, persistConversation]);

  useEffect(() => {
    if (sessionStatus !== "authenticated" || !userId || !organisationId) return;

    const paramId = searchParams.get("conversationId");
    let nextConversationId = paramId;

    if (!nextConversationId || !isValidConversationId(nextConversationId)) {
      nextConversationId = createConversationId();
      router.replace(`/assistant?conversationId=${encodeURIComponent(nextConversationId)}`, {
        scroll: false,
      });
      setConversationId(nextConversationId);
      setMessages([]);
      setRestoreError(null);
      setHydrated(true);
      return;
    }

    setConversationId(nextConversationId);

    const snapshot = loadAssistantConversation(
      userId,
      organisationId,
      nextConversationId
    );

    if (snapshot) {
      setMessages(snapshot.messages);
      pendingScrollRestoreRef.current = snapshot.scrollTop;
      skipAutoScrollRef.current = true;
      setRestoreError(null);
    } else if (paramId) {
      setMessages([]);
      setRestoreError("The previous conversation could not be restored.");
    } else {
      setMessages([]);
      setRestoreError(null);
    }

    setHydrated(true);
  }, [organisationId, router, searchParams, sessionStatus, userId]);

  useEffect(() => {
    if (!hydrated || !conversationId) return;
    persistConversation(messages);
  }, [conversationId, hydrated, messages, persistConversation]);

  useEffect(() => {
    if (pendingScrollRestoreRef.current == null || !scrollRef.current) return;

    scrollRef.current.scrollTop = pendingScrollRestoreRef.current;
    scrollTopRef.current = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
  }, [messages, hydrated]);

  useEffect(() => {
    if (loading || skipAutoScrollRef.current) {
      skipAutoScrollRef.current = false;
      return;
    }

    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading || !conversationId) return;

      setError(null);
      setRestoreError(null);
      setLoading(true);

      const userMessage: ChatTurn = { role: "user", content: trimmed };
      setMessages((current) => [...current, userMessage]);
      setInput("");

      const history: AssistantChatMessage[] = messages.map(({ role, content }) => ({
        role,
        content,
      }));

      try {
        const response = await apiFetch<AssistantApiResponse>("/api/assistant/chat", {
          method: "POST",
          body: JSON.stringify({ message: trimmed, history }),
        });

        if (!response.hasData) {
          setOrgEmpty(true);
        }

        const assistantMessage: ChatTurn = {
          role: "assistant",
          content: response.answer,
          candidates: response.candidates,
          sources: response.sources,
          suggestedActions: response.suggestedActions,
          followUpSuggestions: response.followUpSuggestions,
        };

        setMessages((current) => [...current, assistantMessage]);
      } catch (requestError) {
        const message =
          requestError instanceof Error
            ? requestError.message
            : "Something went wrong. Please try again.";
        setError(message);
        setMessages((current) => current.slice(0, -1));
        setInput(trimmed);
      } finally {
        setLoading(false);
        textareaRef.current?.focus();
      }
    },
    [conversationId, loading, messages]
  );

  const resolveAssistantActionHref = useCallback(
    (href: string) => {
      if (!conversationId) return href;
      return appendAssistantReturnToCandidateHref(href, conversationId);
    },
    [conversationId]
  );

  const showWelcome = hydrated && messages.length === 0 && !loading;

  if (!hydrated || sessionStatus === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-4">
      <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/5 via-background to-background p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">AI Assistant</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Ask natural language questions about your candidates, jobs, applications,
              interviews, and AI analyses. Answers are grounded in your organisation&apos;s
              data only.
            </p>
          </div>
        </div>
      </div>

      {restoreError && (
        <div
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100"
          role="status"
        >
          {restoreError}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card/40 shadow-sm">
        <div
          ref={scrollRef}
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
          onScroll={persistScrollPosition}
        >
          {showWelcome && (
            <div className="space-y-5">
              {orgEmpty ? (
                <EmptyState
                  icon={Bot}
                  title="Not enough data yet"
                  description="Your organisation doesn't have enough recruitment data yet. Add candidates and jobs to start asking questions."
                  action={{ label: "Add candidates", href: "/candidates" }}
                />
              ) : (
                <>
                  <div className="mx-auto max-w-2xl text-center">
                    <p className="text-sm text-muted-foreground">
                      Try a suggested question or ask anything about your hiring pipeline.
                    </p>
                  </div>
                  <div className="mx-auto grid max-w-4xl gap-2 sm:grid-cols-2">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="rounded-xl border border-border/60 bg-background/80 px-4 py-3 text-left text-sm leading-relaxed transition hover:border-primary/40 hover:bg-primary/5"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}-${message.content.slice(0, 24)}`}
              className={cn(
                "flex gap-3",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {message.role === "assistant" && (
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Bot className="h-4 w-4 text-primary" aria-hidden />
                </div>
              )}

              <div
                className={cn(
                  "max-w-3xl space-y-3 rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border/60 bg-background"
                )}
              >
                <div>{renderAnswer(message.content)}</div>

                {message.role === "assistant" &&
                  message.candidates &&
                  message.candidates.length > 0 &&
                  conversationId && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      {message.candidates.map((candidate) => (
                        <AssistantCandidateCardView
                          key={candidate.id}
                          candidate={candidate}
                          conversationId={conversationId}
                          onNavigateToProfile={persistScrollPosition}
                        />
                      ))}
                    </div>
                  )}

                {message.role === "assistant" && message.sources && message.sources.length > 0 && (
                  <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-3">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Based on
                    </p>
                    <ul className="space-y-1 text-sm text-muted-foreground">
                      {message.sources.map((source) => (
                        <li key={`${source.type}-${source.label}`}>• {source.label}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {message.role === "assistant" &&
                  message.suggestedActions &&
                  message.suggestedActions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {message.suggestedActions.map((action) => (
                        <Button
                          key={`${action.label}-${action.href}`}
                          asChild
                          size="sm"
                          variant="outline"
                        >
                          <Link
                            href={resolveAssistantActionHref(action.href)}
                            onClick={persistScrollPosition}
                          >
                            {action.label}
                            <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                          </Link>
                        </Button>
                      ))}
                    </div>
                  )}

                {message.role === "assistant" &&
                  message.followUpSuggestions &&
                  message.followUpSuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {message.followUpSuggestions.map((suggestion) => (
                        <Badge
                          key={suggestion}
                          variant="secondary"
                          className="cursor-pointer px-3 py-1.5 text-xs font-normal hover:bg-secondary/80"
                          onClick={() => void sendMessage(suggestion)}
                        >
                          {suggestion}
                        </Badge>
                      ))}
                    </div>
                  )}
              </div>

              {message.role === "user" && (
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-4 w-4 text-muted-foreground" aria-hidden />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                <Bot className="h-4 w-4 text-primary" aria-hidden />
              </div>
              <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-background px-4 py-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Searching your recruitment data…
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border/60 bg-background/80 p-4">
          {error && (
            <p className="mb-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
          >
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about candidates, skills, interviews, or job matches…"
              rows={2}
              className="min-h-[52px] resize-none"
              disabled={loading}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(input);
                }
              }}
            />
            <Button type="submit" disabled={loading || !input.trim()} className="shrink-0">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <SendHorizontal className="h-4 w-4" aria-hidden />
              )}
              <span className="sr-only">Send</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { NoteVisibilityBadge } from "@/components/candidates/note-visibility-badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api/client";
import { formatRelativeTime } from "@/lib/utils";
import { isNoteEdited } from "@/features/notes/utils";
import { toast } from "@/hooks/use-toast";

export interface TeamNoteMentionUser {
  userId: string;
  name: string;
}

export interface TeamNote {
  id: string;
  content: string;
  mentions?: string[];
  mentionUsers?: TeamNoteMentionUser[];
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
  author: { id: string; firstName: string; lastName: string };
}

interface CandidateDetailCache {
  candidate: {
    notes: TeamNote[];
    [key: string]: unknown;
  };
}

interface TeamNoteCardProps {
  note: TeamNote;
  candidateId: string;
  currentUserId?: string;
  mentionMembers?: Array<{ id: string; firstName: string; lastName: string }>;
}

export function TeamNoteCard({
  note,
  candidateId,
  currentUserId,
  mentionMembers = [],
}: TeamNoteCardProps) {
  const queryClient = useQueryClient();
  const isAuthor = currentUserId === note.author.id;
  const [isEditing, setIsEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editContent, setEditContent] = useState(note.content);
  const [editIsPrivate, setEditIsPrivate] = useState(note.isPrivate);

  const edited = isNoteEdited(note.createdAt, note.updatedAt);
  const mentionedUsers: TeamNoteMentionUser[] =
    note.mentionUsers ??
    (note.mentions ?? [])
      .map((mentionId) => {
        const member = mentionMembers.find((item) => item.id === mentionId);
        if (!member) {
          return null;
        }

        return {
          userId: member.id,
          name: `${member.firstName} ${member.lastName}`.trim(),
        };
      })
      .filter((member): member is TeamNoteMentionUser => Boolean(member));
  const isUnchanged =
    editContent.trim() === note.content.trim() &&
    editIsPrivate === note.isPrivate;
  const canSave = editContent.trim().length > 0 && !isUnchanged;

  useEffect(() => {
    if (!isEditing) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsEditing(false);
        setEditContent(note.content);
        setEditIsPrivate(note.isPrivate);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isEditing, note.content, note.isPrivate]);

  const updateNotesCache = (updater: (notes: TeamNote[]) => TeamNote[]) => {
    queryClient.setQueryData<CandidateDetailCache>(
      ["candidate", candidateId],
      (old) => {
        if (!old?.candidate) return old;
        return {
          ...old,
          candidate: {
            ...old.candidate,
            notes: updater(old.candidate.notes ?? []),
          },
        };
      }
    );
  };

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ note: TeamNote }>(
        `/api/candidates/${candidateId}/notes/${note.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            content: editContent.trim(),
            isPrivate: editIsPrivate,
          }),
        }
      ),
    onSuccess: ({ note: updatedNote }) => {
      updateNotesCache((notes) =>
        notes.map((item) => (item.id === note.id ? updatedNote : item))
      );
      setIsEditing(false);
      toast({ title: "Note updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to update note",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/candidates/${candidateId}/notes/${note.id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      updateNotesCache((notes) => notes.filter((item) => item.id !== note.id));
      setDeleteOpen(false);
      toast({ title: "Note deleted", variant: "success" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to delete note",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const cancelEdit = () => {
    setIsEditing(false);
    setEditContent(note.content);
    setEditIsPrivate(note.isPrivate);
  };

  const startEdit = () => {
    setEditContent(note.content);
    setEditIsPrivate(note.isPrivate);
    setIsEditing(true);
  };

  return (
    <>
      <article
        id={`team-note-${note.id}`}
        className="rounded-xl border border-border/40 p-4 transition-shadow hover:shadow-sm"
        aria-label={`Note by ${note.author.firstName} ${note.author.lastName}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">
              {note.author.firstName} {note.author.lastName}
            </p>
            <NoteVisibilityBadge
              isPrivate={isEditing ? editIsPrivate : note.isPrivate}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <time dateTime={note.createdAt}>
                {formatRelativeTime(note.createdAt)}
              </time>
              {edited && !isEditing && (
                <span className="text-muted-foreground/80" aria-label="Edited">
                  · Edited
                </span>
              )}
            </div>
            {isAuthor && !isEditing && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    aria-label="Note actions"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={startEdit}>
                    <Pencil className="h-4 w-4" aria-hidden />
                    Edit note
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete note
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="mt-3 space-y-3">
            <div className="space-y-2">
              <Label htmlFor={`edit-note-${note.id}`} className="sr-only">
                Edit note content
              </Label>
              <Textarea
                id={`edit-note-${note.id}`}
                value={editContent}
                onChange={(event) => setEditContent(event.target.value)}
                rows={3}
                aria-label="Edit note content"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id={`edit-private-${note.id}`}
                checked={editIsPrivate}
                onCheckedChange={setEditIsPrivate}
              />
              <Label
                htmlFor={`edit-private-${note.id}`}
                className="text-sm font-normal"
              >
                Private note
              </Label>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={updateMutation.isPending}
                onClick={cancelEdit}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!canSave || updateMutation.isPending}
                aria-busy={updateMutation.isPending}
                onClick={() => updateMutation.mutate()}
              >
                {updateMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                Save
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {note.content}
            </p>
            {mentionedUsers.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {mentionedUsers.map((member) => (
                  <span
                    key={member.userId}
                    className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  >
                    @{member.name}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </article>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete note</AlertDialogTitle>
            <AlertDialogDescription>
              Delete this note? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              aria-busy={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Deleting…
                </>
              ) : (
                "Delete note"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

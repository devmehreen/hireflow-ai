import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";
import { createNotificationsForUsers } from "@/lib/notifications/targeted-notifications";
import {
  buildTeamNoteMentionIdempotencyKey,
  buildTeamNotesCandidateLink,
  formatTeamNoteMentionMessage,
  resolveValidMentionUserIds,
} from "@/features/notes/mention-utils";
import {
  serializeNoteForResponse,
  type SerializedNote,
} from "@/features/notes/note-serializer";
import { safeNotifyTeamNoteAdded, candidateNotificationName } from "@/lib/notifications/activity-notifications";

export type CreateTeamNoteInput = {
  organisationId: string;
  authorId: string;
  authorFirstName: string;
  authorLastName: string;
  candidateId: string;
  content: string;
  isPrivate: boolean;
  mentions: string[];
};

export async function notifyTeamNoteMentions(input: {
  organisationId: string;
  actorUserId: string;
  actorFirstName: string;
  actorLastName: string;
  candidateId: string;
  candidateFirstName: string;
  candidateLastName: string;
  noteId: string;
  mentionUserIds: string[];
}): Promise<void> {
  if (input.mentionUserIds.length === 0) {
    return;
  }

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds: input.mentionUserIds,
    actorUserId: input.actorUserId,
    type: "MENTION",
    category: "team_note",
    title: "You were mentioned in a team note",
    message: formatTeamNoteMentionMessage({
      authorFirstName: input.actorFirstName,
      authorLastName: input.actorLastName,
      candidateFirstName: input.candidateFirstName,
      candidateLastName: input.candidateLastName,
    }),
    link: buildTeamNotesCandidateLink(input.candidateId, input.noteId),
    metadata: {
      noteId: input.noteId,
      candidateId: input.candidateId,
    },
    idempotencyKeyForRecipient: (recipientUserId) =>
      buildTeamNoteMentionIdempotencyKey(input.noteId, recipientUserId),
  });
}

export async function safeNotifyTeamNoteMentions(
  input: Parameters<typeof notifyTeamNoteMentions>[0]
): Promise<void> {
  try {
    await notifyTeamNoteMentions(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("[notifications] team note mention notification failed:", message, error);
  }
}

export async function createTeamNote(
  input: CreateTeamNoteInput
): Promise<SerializedNote> {
  const candidate = await prisma.candidate.findFirst({
    where: {
      id: input.candidateId,
      organisationId: input.organisationId,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!candidate) {
    throw new AppError("Candidate not found", 404);
  }

  const mentionUserIds = input.isPrivate
    ? []
    : await resolveValidMentionUserIds({
        organisationId: input.organisationId,
        mentionUserIds: input.mentions,
        actorUserId: input.authorId,
      });

  const note = await prisma.$transaction(async (tx) => {
    return tx.note.create({
      data: {
        content: input.content,
        mentions: mentionUserIds,
        isPrivate: input.isPrivate,
        candidateId: input.candidateId,
        authorId: input.authorId,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  });

  if (!input.isPrivate && mentionUserIds.length > 0) {
    // Note is committed first; notification failures are logged but do not roll back the note.
    await safeNotifyTeamNoteMentions({
      organisationId: input.organisationId,
      actorUserId: input.authorId,
      actorFirstName: input.authorFirstName,
      actorLastName: input.authorLastName,
      candidateId: candidate.id,
      candidateFirstName: candidate.firstName,
      candidateLastName: candidate.lastName,
      noteId: note.id,
      mentionUserIds,
    });
  }

  if (!input.isPrivate) {
    await safeNotifyTeamNoteAdded({
      organisationId: input.organisationId,
      actorUserId: input.authorId,
      candidateId: candidate.id,
      candidateName: candidateNotificationName(candidate),
      authorName: `${input.authorFirstName} ${input.authorLastName}`.trim(),
      isPrivate: input.isPrivate,
      noteId: note.id,
    });
  }

  return serializeNoteForResponse(note, input.organisationId);
}

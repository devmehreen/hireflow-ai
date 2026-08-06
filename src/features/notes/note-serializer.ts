import { prisma } from "@/lib/db/prisma";

export type NoteMentionUser = {
  userId: string;
  name: string;
};

export type NoteAuthor = {
  id: string;
  firstName: string;
  lastName: string;
};

export type NoteRecord = {
  id: string;
  content: string;
  mentions: string[];
  isPrivate: boolean;
  authorId: string;
  candidateId: string;
  createdAt: Date;
  updatedAt: Date;
  author: NoteAuthor;
};

export type SerializedNote = Omit<NoteRecord, "authorId" | "candidateId"> & {
  mentionUsers: NoteMentionUser[];
};

const DELETED_MEMBER_LABEL = "Former member";

export function filterNotesForViewer<T extends { isPrivate: boolean; authorId: string }>(
  notes: T[],
  viewerUserId: string
): T[] {
  return notes.filter(
    (note) => !note.isPrivate || note.authorId === viewerUserId
  );
}

function formatMemberName(input: {
  firstName: string;
  lastName: string;
}): string {
  return `${input.firstName} ${input.lastName}`.trim() || DELETED_MEMBER_LABEL;
}

export async function enrichNotesWithMentions(
  notes: NoteRecord[],
  organisationId: string
): Promise<SerializedNote[]> {
  if (notes.length === 0) {
    return [];
  }

  const mentionUserIds = [
    ...new Set(notes.flatMap((note) => note.mentions ?? []).filter(Boolean)),
  ];

  const mentionedUsers =
    mentionUserIds.length > 0
      ? await prisma.user.findMany({
          where: {
            id: { in: mentionUserIds },
            organisationId,
          },
          select: { id: true, firstName: true, lastName: true, isActive: true },
        })
      : [];

  const mentionNameById = new Map(
    mentionedUsers.map((user) => [user.id, formatMemberName(user)])
  );

  return notes.map(({ authorId: _authorId, candidateId: _candidateId, ...note }) => ({
    ...note,
    mentionUsers: (note.mentions ?? []).map((userId) => ({
      userId,
      name: mentionNameById.get(userId) ?? DELETED_MEMBER_LABEL,
    })),
  }));
}

export async function serializeNoteForResponse(
  note: NoteRecord,
  organisationId: string
): Promise<SerializedNote> {
  const [serialized] = await enrichNotesWithMentions([note], organisationId);
  return serialized;
}

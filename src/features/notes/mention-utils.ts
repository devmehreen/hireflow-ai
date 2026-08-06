import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";

export async function resolveValidMentionUserIds(input: {
  organisationId: string;
  mentionUserIds: string[];
  actorUserId: string;
}): Promise<string[]> {
  const requested = [
    ...new Set(input.mentionUserIds.map((id) => id.trim()).filter(Boolean)),
  ];

  if (requested.length === 0) {
    return [];
  }

  const activeMembers = await prisma.user.findMany({
    where: {
      id: { in: requested },
      organisationId: input.organisationId,
      isActive: true,
    },
    select: { id: true },
  });

  const validIds = new Set(activeMembers.map((member) => member.id));
  const invalidIds = requested.filter((id) => !validIds.has(id));

  if (invalidIds.length > 0) {
    throw new AppError(
      "One or more mentioned users are not active members of this workspace",
      400
    );
  }

  return requested.filter((id) => id !== input.actorUserId);
}

export function buildTeamNoteMentionIdempotencyKey(
  noteId: string,
  recipientUserId: string
): string {
  return `team_note:mention:${noteId}:${recipientUserId}`;
}

export function buildTeamNotesCandidateLink(
  candidateId: string,
  noteId?: string
): string {
  const params = new URLSearchParams({ section: "notes" });
  if (noteId) {
    params.set("noteId", noteId);
  }
  return `/candidates/${candidateId}?${params.toString()}`;
}

export function formatTeamNoteMentionMessage(input: {
  authorFirstName: string;
  authorLastName: string;
  candidateFirstName: string;
  candidateLastName: string;
}): string {
  const authorName =
    `${input.authorFirstName} ${input.authorLastName}`.trim() || "A teammate";
  const candidateName =
    `${input.candidateFirstName} ${input.candidateLastName}`.trim() ||
    "a candidate";

  return `${authorName} mentioned you on ${candidateName}.`;
}

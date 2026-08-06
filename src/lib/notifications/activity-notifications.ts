import type { NotificationChannel, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ActivityCategory =
  | "candidate_added"
  | "cv_analysis"
  | "job_match"
  | "interview_questions"
  | "team_note"
  | "stage_changed";

export interface ActivityNotificationInput {
  organisationId: string;
  actorUserId: string;
  channel: NotificationChannel;
  category: ActivityCategory;
  title: string;
  message: string;
  candidateId?: string;
  link?: string;
  extraMetadata?: Record<string, unknown>;
}

export async function notifyOrganisationActivity(
  input: ActivityNotificationInput
): Promise<void> {
  const recipients = await prisma.user.findMany({
    where: {
      organisationId: input.organisationId,
      id: { not: input.actorUserId },
    },
    select: { id: true },
  });

  if (recipients.length === 0) return;

  const link =
    input.link ??
    (input.candidateId ? `/candidates/${input.candidateId}` : undefined);

  const metadata: Prisma.InputJsonValue = {
    category: input.category,
    ...(input.candidateId ? { candidateId: input.candidateId } : {}),
    ...input.extraMetadata,
  };

  await prisma.notification.createMany({
    data: recipients.map((user) => ({
      userId: user.id,
      organisationId: input.organisationId,
      type: input.channel,
      title: input.title,
      message: input.message,
      link: link ?? null,
      metadata,
    })),
  });
}

export function candidateNotificationName(candidate: {
  firstName: string;
  lastName: string;
}): string {
  return `${candidate.firstName} ${candidate.lastName}`.trim();
}

export interface TeamNoteNotificationInput {
  organisationId: string;
  actorUserId: string;
  candidateId: string;
  candidateName: string;
  authorName: string;
  isPrivate: boolean;
  noteId: string;
}

export async function notifyTeamNoteAdded(
  input: TeamNoteNotificationInput
): Promise<number> {
  // Private notes are only visible to the author; no other eligible recipients.
  // Shared notes notify only @mentioned users (handled in the notes API route).
  if (input.isPrivate) {
    return 0;
  }

  return 0;
}

export async function safeNotifyTeamNoteAdded(
  input: TeamNoteNotificationInput
): Promise<void> {
  try {
    await notifyTeamNoteAdded(input);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "unknown notification error";
    console.error("[notifications] team note notification failed:", message);
  }
}

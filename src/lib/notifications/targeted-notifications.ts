import type { NotificationChannel, PipelineStage, Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { resolveTimezone } from "@/features/interviews/interview-scheduling";
import type { ActivityCategory } from "@/lib/notifications/activity-notifications";
import {
  buildInterviewNotificationIdempotencyKey,
  interviewRescheduleEventVersion,
} from "@/lib/notifications/idempotency-keys";

export type NotificationCategory =
  | ActivityCategory
  | "welcome"
  | "test"
  | "interview_scheduled"
  | "interview_rescheduled"
  | "interview_updated"
  | "interview_cancelled"
  | "offer_pending";

export interface CreateNotificationsInput {
  organisationId: string;
  recipientUserIds: string[];
  actorUserId?: string;
  type: NotificationChannel;
  category: NotificationCategory;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
  /** Stable deduplication key per recipient; omitted keys are not idempotent. */
  idempotencyKeyForRecipient?: (recipientUserId: string) => string;
}

export function uniqueRecipientIds(
  recipientUserIds: Iterable<string>,
  actorUserId?: string
): string[] {
  const ids = new Set<string>();
  for (const id of recipientUserIds) {
    if (!id || id === actorUserId) continue;
    ids.add(id);
  }
  return [...ids];
}

export async function createNotificationsForUsers(
  input: CreateNotificationsInput
): Promise<number> {
  const recipientIds = uniqueRecipientIds(
    input.recipientUserIds,
    input.actorUserId
  );

  if (recipientIds.length === 0) {
    return 0;
  }

  const activeRecipients = await prisma.user.findMany({
    where: {
      id: { in: recipientIds },
      organisationId: input.organisationId,
      isActive: true,
    },
    select: { id: true },
  });

  if (activeRecipients.length === 0) {
    return 0;
  }

  const metadata: Prisma.InputJsonValue = {
    category: input.category,
    ...input.metadata,
  };

  const rows = activeRecipients.map((user) => ({
    userId: user.id,
    organisationId: input.organisationId,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link ?? null,
    metadata,
    idempotencyKey: input.idempotencyKeyForRecipient?.(user.id) ?? null,
  }));

  const result = await prisma.notification.createMany({
    data: rows,
    skipDuplicates: true,
  });

  return result.count;
}

export function formatInterviewScheduleDateTime(
  scheduledAt: Date,
  timeZone: string
): string {
  const datePart = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(scheduledAt);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(scheduledAt);

  return `${datePart} at ${timePart}`;
}

export function resolveInterviewNotificationRecipients(input: {
  assigneeId: string | null;
  jobCreatedById: string;
  actorUserId: string;
}): string[] {
  if (input.assigneeId) {
    return uniqueRecipientIds([input.assigneeId], input.actorUserId);
  }

  return uniqueRecipientIds([input.jobCreatedById], input.actorUserId);
}

export async function notifyWelcomeToWorkspace(input: {
  organisationId: string;
  userId: string;
  organisationName: string;
  role: UserRole;
}): Promise<void> {
  const existingWelcome = await prisma.notification.findFirst({
    where: {
      userId: input.userId,
      organisationId: input.organisationId,
      metadata: {
        path: ["category"],
        equals: "welcome",
      },
    },
    select: { id: true },
  });

  if (existingWelcome) {
    return;
  }

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds: [input.userId],
    type: "SYSTEM",
    category: "welcome",
    title: `Welcome to ${input.organisationName}`,
    message: `You joined the workspace as ${ROLE_LABELS[input.role]}.`,
    link: "/dashboard",
    metadata: {
      role: input.role,
    },
  });
}

type InterviewNotificationContext = {
  organisationId: string;
  actorUserId: string;
  interviewId: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  title: string;
  scheduledAt: Date;
  assigneeId: string | null;
  jobCreatedById: string;
  timezone?: string | null;
};

export async function notifyInterviewScheduled(
  input: InterviewNotificationContext
): Promise<void> {
  const recipientUserIds = resolveInterviewNotificationRecipients({
    assigneeId: input.assigneeId,
    jobCreatedById: input.jobCreatedById,
    actorUserId: input.actorUserId,
  });

  if (recipientUserIds.length === 0) {
    return;
  }

  const timezone = resolveTimezone(input.timezone);
  const when = formatInterviewScheduleDateTime(input.scheduledAt, timezone);
  const hasAssignee = Boolean(input.assigneeId);

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds,
    actorUserId: input.actorUserId,
    type: hasAssignee ? "ASSIGNMENT" : "INTERVIEW_SCHEDULED",
    category: "interview_scheduled",
    title: hasAssignee
      ? "You were assigned to an interview"
      : "Interview scheduled",
    message: `${input.title} with ${input.candidateName} is scheduled for ${when}.`,
    link: `/calendar`,
    metadata: {
      candidateId: input.candidateId,
      applicationId: input.applicationId,
      interviewId: input.interviewId,
    },
    idempotencyKeyForRecipient: (recipientUserId) =>
      buildInterviewNotificationIdempotencyKey({
        organisationId: input.organisationId,
        recipientUserId,
        interviewId: input.interviewId,
        event: "INTERVIEW_ASSIGNED",
      }),
  });
}

export async function notifyInterviewRescheduled(
  input: InterviewNotificationContext
): Promise<void> {
  const recipientUserIds = resolveInterviewNotificationRecipients({
    assigneeId: input.assigneeId,
    jobCreatedById: input.jobCreatedById,
    actorUserId: input.actorUserId,
  });

  if (recipientUserIds.length === 0) {
    return;
  }

  const timezone = resolveTimezone(input.timezone);
  const when = formatInterviewScheduleDateTime(input.scheduledAt, timezone);

  const eventVersion = interviewRescheduleEventVersion(input.scheduledAt);

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds,
    actorUserId: input.actorUserId,
    type: "INTERVIEW_REMINDER",
    category: "interview_rescheduled",
    title: "Interview rescheduled",
    message: `${input.title} with ${input.candidateName} is now scheduled for ${when}.`,
    link: `/calendar`,
    metadata: {
      candidateId: input.candidateId,
      applicationId: input.applicationId,
      interviewId: input.interviewId,
    },
    idempotencyKeyForRecipient: (recipientUserId) =>
      buildInterviewNotificationIdempotencyKey({
        organisationId: input.organisationId,
        recipientUserId,
        interviewId: input.interviewId,
        event: "INTERVIEW_RESCHEDULED",
        eventVersion,
      }),
  });
}

export async function notifyInterviewUpdated(
  input: InterviewNotificationContext
): Promise<void> {
  const recipientUserIds = resolveInterviewNotificationRecipients({
    assigneeId: input.assigneeId,
    jobCreatedById: input.jobCreatedById,
    actorUserId: input.actorUserId,
  });

  if (recipientUserIds.length === 0) {
    return;
  }

  const timezone = resolveTimezone(input.timezone);
  const when = formatInterviewScheduleDateTime(input.scheduledAt, timezone);

  const eventVersion = interviewRescheduleEventVersion(input.scheduledAt);

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds,
    actorUserId: input.actorUserId,
    type: "INTERVIEW_SCHEDULED",
    category: "interview_updated",
    title: "Interview updated",
    message: `${input.title} with ${input.candidateName} is now scheduled for ${when}.`,
    link: `/candidates/${input.candidateId}`,
    metadata: {
      candidateId: input.candidateId,
      applicationId: input.applicationId,
      interviewId: input.interviewId,
    },
    idempotencyKeyForRecipient: (recipientUserId) =>
      buildInterviewNotificationIdempotencyKey({
        organisationId: input.organisationId,
        recipientUserId,
        interviewId: input.interviewId,
        event: "INTERVIEW_UPDATED",
        eventVersion,
      }),
  });
}

export async function notifyInterviewCancelled(input: {
  organisationId: string;
  actorUserId: string;
  interviewId: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  title: string;
  assigneeId: string | null;
  jobCreatedById: string;
}): Promise<void> {
  const recipientUserIds = resolveInterviewNotificationRecipients({
    assigneeId: input.assigneeId,
    jobCreatedById: input.jobCreatedById,
    actorUserId: input.actorUserId,
  });

  if (recipientUserIds.length === 0) {
    return;
  }

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds,
    actorUserId: input.actorUserId,
    type: "INTERVIEW_REMINDER",
    category: "interview_cancelled",
    title: "Interview cancelled",
    message: `${input.title} with ${input.candidateName} was cancelled.`,
    link: `/calendar`,
    metadata: {
      candidateId: input.candidateId,
      applicationId: input.applicationId,
      interviewId: input.interviewId,
    },
    idempotencyKeyForRecipient: (recipientUserId) =>
      buildInterviewNotificationIdempotencyKey({
        organisationId: input.organisationId,
        recipientUserId,
        interviewId: input.interviewId,
        event: "INTERVIEW_CANCELLED",
      }),
  });
}

export async function notifyApplicationStageChanged(input: {
  organisationId: string;
  actorUserId: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  jobCreatedById: string;
  toStage: PipelineStage;
}): Promise<void> {
  const recipientIds = new Set<string>(
    uniqueRecipientIds([input.jobCreatedById], input.actorUserId)
  );

  if (input.toStage === "OFFER") {
    const approvers = await prisma.user.findMany({
      where: {
        organisationId: input.organisationId,
        isActive: true,
        role: { in: ["OWNER", "HR_ADMIN"] },
        id: { not: input.actorUserId },
      },
      select: { id: true },
    });
    approvers.forEach((user) => recipientIds.add(user.id));
  }

  if (recipientIds.size === 0) {
    return;
  }

  const stageLabel = input.toStage
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

  const isOffer = input.toStage === "OFFER";

  await createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds: [...recipientIds],
    actorUserId: input.actorUserId,
    type: isOffer ? "OFFER_SENT" : "STAGE_CHANGED",
    category: isOffer ? "offer_pending" : "stage_changed",
    title: isOffer ? "Offer awaiting approval" : "Application stage updated",
    message: isOffer
      ? `${input.candidateName} for ${input.jobTitle} moved to Offer and may need your review.`
      : `${input.candidateName} for ${input.jobTitle} moved to ${stageLabel}.`,
    link: `/candidates/${input.candidateId}`,
    metadata: {
      candidateId: input.candidateId,
      applicationId: input.applicationId,
      stage: input.toStage,
    },
  });
}

export async function notifyDevelopmentTestNotification(input: {
  organisationId: string;
  recipientUserId: string;
  actorUserId: string;
}): Promise<number> {
  return createNotificationsForUsers({
    organisationId: input.organisationId,
    recipientUserIds: [input.recipientUserId],
    actorUserId: input.actorUserId,
    type: "SYSTEM",
    category: "test",
    title: "Test notification",
    message:
      "This is a development test notification to verify the in-app notification pipeline.",
    link: "/dashboard",
    metadata: {
      test: true,
    },
  });
}

export function safeNotify(promise: Promise<unknown>): void {
  void promise.catch((error) => {
    const message =
      error instanceof Error ? error.message : "unknown notification error";
    console.error("[notifications]", message);
  });
}

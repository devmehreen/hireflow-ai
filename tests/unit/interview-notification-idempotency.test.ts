jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
    },
    notification: {
      createMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import {
  buildInterviewNotificationIdempotencyKey,
  interviewRescheduleEventVersion,
} from "@/lib/notifications/idempotency-keys";
import { dedupeNotificationsById } from "@/lib/notifications/dedupe-notifications";
import {
  createNotificationsForUsers,
  notifyInterviewCancelled,
  notifyInterviewRescheduled,
  notifyInterviewScheduled,
  uniqueRecipientIds,
} from "@/lib/notifications/targeted-notifications";
import {
  hasInterviewRescheduleChanges,
  notifyAfterInterviewCancelled,
  notifyAfterInterviewUpdated,
} from "@/features/interviews/interview-notification-service";

const baseInterview = {
  id: "interview-1",
  applicationId: "application-1",
  title: "Technical Interview",
  scheduledAt: new Date("2026-08-10T21:36:00.000Z"),
  status: "SCHEDULED" as const,
  assigneeId: "recruiter-2",
  duration: 60,
  location: "Room A",
  meetingUrl: null,
  application: {
    candidate: { id: "candidate-1", firstName: "Emily", lastName: "Chen" },
    job: { createdById: "owner-1" },
  },
};

describe("buildInterviewNotificationIdempotencyKey", () => {
  it("builds stable assigned and cancelled keys", () => {
    expect(
      buildInterviewNotificationIdempotencyKey({
        organisationId: "org-1",
        recipientUserId: "user-1",
        interviewId: "interview-1",
        event: "INTERVIEW_ASSIGNED",
      })
    ).toBe("org-1:user-1:interview-1:INTERVIEW_ASSIGNED");

    expect(
      buildInterviewNotificationIdempotencyKey({
        organisationId: "org-1",
        recipientUserId: "user-1",
        interviewId: "interview-1",
        event: "INTERVIEW_CANCELLED",
      })
    ).toBe("org-1:user-1:interview-1:INTERVIEW_CANCELLED");
  });

  it("includes event version for reschedules", () => {
    const scheduledAt = new Date("2026-08-11T10:00:00.000Z");
    expect(
      buildInterviewNotificationIdempotencyKey({
        organisationId: "org-1",
        recipientUserId: "user-1",
        interviewId: "interview-1",
        event: "INTERVIEW_RESCHEDULED",
        eventVersion: interviewRescheduleEventVersion(scheduledAt),
      })
    ).toBe(
      `org-1:user-1:interview-1:INTERVIEW_RESCHEDULED:${scheduledAt.getTime()}`
    );
  });
});

describe("uniqueRecipientIds", () => {
  it("deduplicates repeated participant IDs", () => {
    expect(
      uniqueRecipientIds(
        ["recruiter-2", "recruiter-2", "recruiter-2"],
        "owner-1"
      )
    ).toEqual(["recruiter-2"]);
  });

  it("excludes the actor once", () => {
    expect(
      uniqueRecipientIds(["owner-1", "recruiter-2", "owner-1"], "owner-1")
    ).toEqual(["recruiter-2"]);
  });
});

describe("createNotificationsForUsers idempotency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("passes idempotency keys and skipDuplicates for assignment notifications", async () => {
    await notifyInterviewScheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-10T21:36:00.000Z"),
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: "recruiter-2",
          organisationId: "org-1",
          idempotencyKey: "org-1:recruiter-2:interview-1:INTERVIEW_ASSIGNED",
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("does not create a second assignment notification on API retry", async () => {
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 0 });

    await notifyInterviewScheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-10T21:36:00.000Z"),
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    await notifyInterviewScheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-10T21:36:00.000Z"),
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledTimes(2);
    expect(prisma.notification.createMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skipDuplicates: true })
    );
  });

  it("creates one notification per distinct recipient", async () => {
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValue([{ id: "user-a" }, { id: "user-b" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 2 });

    await createNotificationsForUsers({
      organisationId: "org-1",
      recipientUserIds: ["user-a", "user-b"],
      type: "SYSTEM",
      category: "test",
      title: "Test",
      message: "Hello",
      idempotencyKeyForRecipient: (recipientUserId) => `test:${recipientUserId}`,
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ userId: "user-a", idempotencyKey: "test:user-a" }),
        expect.objectContaining({ userId: "user-b", idempotencyKey: "test:user-b" }),
      ],
      skipDuplicates: true,
    });
  });
});

describe("interview reschedule idempotency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("uses scheduledAt as the event version", async () => {
    const scheduledAt = new Date("2026-08-12T14:00:00.000Z");

    await notifyInterviewRescheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt,
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          idempotencyKey: `org-1:recruiter-2:interview-1:INTERVIEW_RESCHEDULED:${scheduledAt.getTime()}`,
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("creates a new key for a genuinely different reschedule time", async () => {
    const first = new Date("2026-08-12T14:00:00.000Z");
    const second = new Date("2026-08-13T09:30:00.000Z");

    await notifyInterviewRescheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: first,
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    await notifyInterviewRescheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: second,
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: [
          expect.objectContaining({
            idempotencyKey: `org-1:recruiter-2:interview-1:INTERVIEW_RESCHEDULED:${second.getTime()}`,
          }),
        ],
      })
    );
  });
});

describe("interview cancellation idempotency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("uses a stable cancelled key", async () => {
    await notifyInterviewCancelled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          idempotencyKey: "org-1:recruiter-2:interview-1:INTERVIEW_CANCELLED",
        }),
      ],
      skipDuplicates: true,
    });
  });
});

describe("notifyAfterInterviewUpdated", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("does not notify when reschedule fields are unchanged", async () => {
    await notifyAfterInterviewUpdated({
      existing: baseInterview,
      updated: baseInterview,
      updates: {
        scheduledAt: baseInterview.scheduledAt.toISOString(),
        duration: baseInterview.duration,
        assigneeId: baseInterview.assigneeId ?? undefined,
        location: baseInterview.location ?? undefined,
        meetingUrl: baseInterview.meetingUrl ?? undefined,
      },
      organisationId: "org-1",
      actorUserId: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("does not notify when cancelling an already cancelled interview", async () => {
    const cancelled = { ...baseInterview, status: "CANCELLED" as const };

    await notifyAfterInterviewUpdated({
      existing: cancelled,
      updated: cancelled,
      updates: { status: "CANCELLED" },
      organisationId: "org-1",
      actorUserId: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("notifies once when schedule changes", async () => {
    const updated = {
      ...baseInterview,
      scheduledAt: new Date("2026-08-15T11:00:00.000Z"),
    };

    await notifyAfterInterviewUpdated({
      existing: baseInterview,
      updated,
      updates: { scheduledAt: updated.scheduledAt.toISOString() },
      organisationId: "org-1",
      actorUserId: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
  });
});

describe("notifyAfterInterviewCancelled", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("does not notify when interview was already cancelled", async () => {
    const cancelled = { ...baseInterview, status: "CANCELLED" as const };

    await notifyAfterInterviewCancelled({
      existing: cancelled,
      updated: cancelled,
      organisationId: "org-1",
      actorUserId: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("hasInterviewRescheduleChanges", () => {
  it("returns false when submitted values match existing interview", () => {
    expect(
      hasInterviewRescheduleChanges(baseInterview, {
        scheduledAt: baseInterview.scheduledAt.toISOString(),
        duration: baseInterview.duration,
        assigneeId: baseInterview.assigneeId ?? undefined,
        location: baseInterview.location ?? undefined,
        meetingUrl: baseInterview.meetingUrl ?? undefined,
      })
    ).toBe(false);
  });
});

describe("dedupeNotificationsById", () => {
  it("removes duplicate API rows by notification id", () => {
    const items = [
      { id: "n-1", title: "A" },
      { id: "n-2", title: "B" },
      { id: "n-1", title: "A duplicate row" },
    ];

    expect(dedupeNotificationsById(items)).toEqual([
      { id: "n-1", title: "A" },
      { id: "n-2", title: "B" },
    ]);
  });

  it("preserves distinct notification ids with similar text", () => {
    const items = [
      { id: "n-1", title: "Interview rescheduled" },
      { id: "n-2", title: "Interview rescheduled" },
    ];

    expect(dedupeNotificationsById(items)).toHaveLength(2);
  });
});

describe("cross-organisation isolation", () => {
  it("builds organisation-scoped idempotency keys", () => {
    const org1 = buildInterviewNotificationIdempotencyKey({
      organisationId: "org-1",
      recipientUserId: "user-1",
      interviewId: "interview-1",
      event: "INTERVIEW_ASSIGNED",
    });
    const org2 = buildInterviewNotificationIdempotencyKey({
      organisationId: "org-2",
      recipientUserId: "user-1",
      interviewId: "interview-1",
      event: "INTERVIEW_ASSIGNED",
    });

    expect(org1).not.toEqual(org2);
  });
});

describe("React Strict Mode simulation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("double-invoked assignment handler uses the same idempotency key", async () => {
    const payload = {
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-10T21:36:00.000Z"),
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    };

    await Promise.all([
      notifyInterviewScheduled(payload),
      notifyInterviewScheduled(payload),
    ]);

    const calls = jest.mocked(prisma.notification.createMany).mock.calls;
    expect(calls).toHaveLength(2);
    const firstData = calls[0]?.[0]?.data;
    const secondData = calls[1]?.[0]?.data;
    const firstRow = Array.isArray(firstData) ? firstData[0] : firstData;
    const secondRow = Array.isArray(secondData) ? secondData[0] : secondData;
    expect(firstRow?.idempotencyKey).toBe(secondRow?.idempotencyKey);
    expect(calls[0]?.[0]?.skipDuplicates).toBe(true);
  });
});

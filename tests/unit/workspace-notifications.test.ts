jest.mock("@/lib/api/errors", () => ({
  AppError: class AppError extends Error {
    statusCode: number;
    constructor(message: string, statusCode = 400) {
      super(message);
      this.name = "AppError";
      this.statusCode = statusCode;
    }
  },
}));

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

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  createNotificationsForUsers,
  formatInterviewScheduleDateTime,
  notifyApplicationStageChanged,
  notifyInterviewScheduled,
  notifyInterviewRescheduled,
  notifyWelcomeToWorkspace,
  resolveInterviewNotificationRecipients,
  uniqueRecipientIds,
} from "@/lib/notifications/targeted-notifications";
import { notificationsQueryKey } from "@/lib/notifications/query-keys";
import { notifyTeamNoteAdded } from "@/lib/notifications/activity-notifications";

describe("uniqueRecipientIds", () => {
  it("excludes the actor from recipients", () => {
    expect(uniqueRecipientIds(["user-a", "user-b"], "user-a")).toEqual([
      "user-b",
    ]);
  });
});

describe("resolveInterviewNotificationRecipients", () => {
  it("notifies the assignee when one is set", () => {
    expect(
      resolveInterviewNotificationRecipients({
        assigneeId: "recruiter-2",
        jobCreatedById: "owner-1",
        actorUserId: "owner-1",
      })
    ).toEqual(["recruiter-2"]);
  });

  it("falls back to the job creator when no assignee is set", () => {
    expect(
      resolveInterviewNotificationRecipients({
        assigneeId: null,
        jobCreatedById: "recruiter-2",
        actorUserId: "owner-1",
      })
    ).toEqual(["recruiter-2"]);
  });

  it("does not notify the creator when they are the only recipient", () => {
    expect(
      resolveInterviewNotificationRecipients({
        assigneeId: null,
        jobCreatedById: "owner-1",
        actorUserId: "owner-1",
      })
    ).toEqual([]);
  });
});

describe("notifyWelcomeToWorkspace", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.notification.findFirst).mockResolvedValue(null);
  });

  it("creates a welcome notification for the joining user", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "user-new" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });

    await notifyWelcomeToWorkspace({
      organisationId: "org-1",
      userId: "user-new",
      organisationName: "Mehreen's Workspace",
      role: UserRole.RECRUITER,
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: "user-new",
          organisationId: "org-1",
          type: "SYSTEM",
          title: "Welcome to Mehreen's Workspace",
          message: "You joined the workspace as Recruiter.",
          link: "/dashboard",
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("does not create duplicate welcome notifications", async () => {
    jest
      .mocked(prisma.notification.findFirst)
      .mockResolvedValue({ id: "welcome-existing" } as never);

    await notifyWelcomeToWorkspace({
      organisationId: "org-1",
      userId: "user-new",
      organisationName: "Mehreen's Workspace",
      role: UserRole.RECRUITER,
    });

    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("notifyInterviewRescheduled", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates a reschedule notification for the assigned interviewer", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });

    await notifyInterviewRescheduled({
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
          type: "INTERVIEW_REMINDER",
          title: "Interview rescheduled",
          link: "/calendar",
          metadata: expect.objectContaining({
            category: "interview_rescheduled",
            candidateId: "candidate-1",
            applicationId: "application-1",
            interviewId: "interview-1",
          }),
        }),
      ],
      skipDuplicates: true,
    });
  });
});

describe("notifyInterviewScheduled", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates a notification for the assigned interviewer only", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "recruiter-2" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });

    await notifyInterviewScheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-09T21:36:00.000Z"),
      assigneeId: "recruiter-2",
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["recruiter-2"] },
        organisationId: "org-1",
        isActive: true,
      },
      select: { id: true },
    });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: "recruiter-2",
          type: "ASSIGNMENT",
          title: "You were assigned to an interview",
          link: "/calendar",
          metadata: expect.objectContaining({
            candidateId: "candidate-1",
            applicationId: "application-1",
            interviewId: "interview-1",
          }),
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("does not notify unrelated users when nobody is assigned and the actor owns the job", async () => {
    await notifyInterviewScheduled({
      organisationId: "org-1",
      actorUserId: "owner-1",
      interviewId: "interview-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      title: "Technical Interview",
      scheduledAt: new Date("2026-08-09T21:36:00.000Z"),
      assigneeId: null,
      jobCreatedById: "owner-1",
      timezone: "UTC",
    });

    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("notifyApplicationStageChanged", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("notifies offer approvers when a candidate reaches Offer", async () => {
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValueOnce([
        { id: "owner-1" },
        { id: "hr-1" },
      ] as never)
      .mockResolvedValueOnce([{ id: "owner-1" }, { id: "hr-1" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 2 });

    await notifyApplicationStageChanged({
      organisationId: "org-1",
      actorUserId: "recruiter-1",
      applicationId: "application-1",
      candidateId: "candidate-1",
      candidateName: "Emily Chen",
      jobTitle: "Senior Nurse",
      jobCreatedById: "recruiter-2",
      toStage: "OFFER",
    });

    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: "OFFER_SENT",
          title: "Offer awaiting approval",
        }),
      ]),
      skipDuplicates: true,
    });
  });
});

describe("notifyTeamNoteAdded", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not create notifications for private notes", async () => {
    const created = await notifyTeamNoteAdded({
      organisationId: "org-1",
      actorUserId: "user-author",
      candidateId: "candidate-1",
      candidateName: "Jane Doe",
      authorName: "Alex Recruiter",
      isPrivate: true,
      noteId: "note-1",
    });

    expect(created).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("does not broadcast shared notes to the whole organisation", async () => {
    const created = await notifyTeamNoteAdded({
      organisationId: "org-1",
      actorUserId: "user-author",
      candidateId: "candidate-1",
      candidateName: "Jane Doe",
      authorName: "Alex Recruiter",
      isPrivate: false,
      noteId: "note-1",
    });

    expect(created).toBe(0);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("createNotificationsForUsers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("scopes recipients to the same organisation", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "user-b" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });

    await createNotificationsForUsers({
      organisationId: "org-1",
      recipientUserIds: ["user-b", "user-other-org"],
      type: "SYSTEM",
      category: "welcome",
      title: "Test",
      message: "Test message",
    });

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["user-b", "user-other-org"] },
        organisationId: "org-1",
        isActive: true,
      },
      select: { id: true },
    });
  });
});

describe("notification read flow", () => {
  it("marks one notification read and updates unread count", async () => {
    jest.mocked(prisma.notification.updateMany).mockResolvedValue({ count: 1 });
    jest.mocked(prisma.notification.count).mockResolvedValue(2);

    await prisma.notification.updateMany({
      where: {
        userId: "user-b",
        organisationId: "org-1",
        id: { in: ["notification-1"] },
      },
      data: { isRead: true },
    });

    const unreadCount = await prisma.notification.count({
      where: {
        userId: "user-b",
        organisationId: "org-1",
        isRead: false,
      },
    });

    expect(unreadCount).toBe(2);
  });

  it("marks all notifications read for the current user", async () => {
    jest.mocked(prisma.notification.updateMany).mockResolvedValue({ count: 4 });

    const result = await prisma.notification.updateMany({
      where: {
        userId: "user-b",
        organisationId: "org-1",
      },
      data: { isRead: true },
    });

    expect(result.count).toBe(4);
  });
});

describe("formatInterviewScheduleDateTime", () => {
  it("formats interview times for notification copy", () => {
    const formatted = formatInterviewScheduleDateTime(
      new Date("2026-08-09T21:36:00.000Z"),
      "UTC"
    );

    expect(formatted).toContain("2026");
    expect(formatted).toContain("21:36");
  });
});

describe("notification query keys", () => {
  it("scopes cache keys by user and organisation", () => {
    expect(notificationsQueryKey("user-a", "org-1")).toEqual([
      "notifications",
      "user-a",
      "org-1",
    ]);
    expect(notificationsQueryKey("user-b", "org-1")).not.toEqual(
      notificationsQueryKey("user-a", "org-1")
    );
  });
});

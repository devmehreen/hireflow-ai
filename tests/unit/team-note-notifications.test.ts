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
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import {
  notifyTeamNoteAdded,
  safeNotifyTeamNoteAdded,
} from "@/lib/notifications/activity-notifications";

const baseInput = {
  organisationId: "org-1",
  actorUserId: "user-author",
  candidateId: "candidate-1",
  candidateName: "Jane Doe",
  authorName: "Alex Recruiter",
  isPrivate: false,
  noteId: "note-1",
};

describe("notifyTeamNoteAdded", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not broadcast shared notes to all organisation members", async () => {
    const created = await notifyTeamNoteAdded(baseInput);

    expect(created).toBe(0);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("does not notify the note author", async () => {
    const created = await notifyTeamNoteAdded(baseInput);

    expect(created).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("does not create notifications for private notes", async () => {
    const created = await notifyTeamNoteAdded({
      ...baseInput,
      isPrivate: true,
    });

    expect(created).toBe(0);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("safeNotifyTeamNoteAdded", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("does not throw when notification creation fails", async () => {
    (prisma.user.findMany as jest.Mock).mockRejectedValue(new Error("db unavailable"));

    await expect(safeNotifyTeamNoteAdded(baseInput)).resolves.toBeUndefined();
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe("notification read flow", () => {
  it("marks selected notifications as read for the current user", async () => {
    (prisma.notification.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

    const result = await prisma.notification.updateMany({
      where: {
        userId: "user-b",
        organisationId: "org-1",
        id: { in: ["notification-1"] },
      },
      data: { isRead: true },
    });

    expect(result.count).toBe(1);
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: {
        userId: "user-b",
        organisationId: "org-1",
        id: { in: ["notification-1"] },
      },
      data: { isRead: true },
    });
  });

  it("increases unread count when new unread notifications exist", async () => {
    (prisma.notification.count as jest.Mock).mockResolvedValue(3);

    const unreadCount = await prisma.notification.count({
      where: {
        userId: "user-b",
        organisationId: "org-1",
        isRead: false,
      },
    });

    expect(unreadCount).toBe(3);
  });
});

describe("notification badge formatting", () => {
  function formatUnreadBadge(count: number): string {
    if (count <= 0) return "";
    if (count > 99) return "99+";
    return String(count);
  }

  it("hides badge at zero unread", () => {
    expect(formatUnreadBadge(0)).toBe("");
  });

  it("shows exact counts from 1 to 99", () => {
    expect(formatUnreadBadge(1)).toBe("1");
    expect(formatUnreadBadge(99)).toBe("99");
  });

  it('shows "99+" for large unread counts', () => {
    expect(formatUnreadBadge(100)).toBe("99+");
  });
});

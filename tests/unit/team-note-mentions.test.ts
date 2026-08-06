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
    candidate: {
      findFirst: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    note: {
      create: jest.fn(),
    },
    notification: {
      createMany: jest.fn(),
    },
    $transaction: jest.fn(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma)
    ),
  },
}));

jest.mock("@/lib/notifications/activity-notifications", () => ({
  safeNotifyTeamNoteAdded: jest.fn(),
  candidateNotificationName: (candidate: { firstName: string; lastName: string }) =>
    `${candidate.firstName} ${candidate.lastName}`.trim(),
}));

import { prisma } from "@/lib/db/prisma";
import { createNotificationsForUsers } from "@/lib/notifications/targeted-notifications";
import {
  buildTeamNoteMentionIdempotencyKey,
  buildTeamNotesCandidateLink,
  formatTeamNoteMentionMessage,
  resolveValidMentionUserIds,
} from "@/features/notes/mention-utils";
import {
  createTeamNote,
  notifyTeamNoteMentions,
  safeNotifyTeamNoteMentions,
} from "@/features/notes/note-service";
import { safeNotifyTeamNoteAdded } from "@/lib/notifications/activity-notifications";
import { AppError } from "@/lib/api/errors";

const candidate = {
  id: "candidate-1",
  firstName: "Emily",
  lastName: "Chen",
};

const createdNote = {
  id: "note-1",
  content: "Strong communication skills",
  mentions: ["user-mentioned"],
  isPrivate: false,
  candidateId: "candidate-1",
  authorId: "user-author",
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-01T10:00:00.000Z"),
  author: {
    id: "user-author",
    firstName: "Mehreen",
    lastName: "Afzal",
  },
};

describe("resolveValidMentionUserIds", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns validated mention IDs for active workspace members", async () => {
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValue([{ id: "user-mentioned" }] as never);

    await expect(
      resolveValidMentionUserIds({
        organisationId: "org-1",
        mentionUserIds: ["user-mentioned"],
        actorUserId: "user-author",
      })
    ).resolves.toEqual(["user-mentioned"]);
  });

  it("rejects mention IDs outside the workspace", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([] as never);

    await expect(
      resolveValidMentionUserIds({
        organisationId: "org-1",
        mentionUserIds: ["user-outside"],
        actorUserId: "user-author",
      })
    ).rejects.toBeInstanceOf(AppError);
  });

  it("deduplicates repeated mention IDs", async () => {
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValue([{ id: "user-mentioned" }] as never);

    await expect(
      resolveValidMentionUserIds({
        organisationId: "org-1",
        mentionUserIds: ["user-mentioned", "user-mentioned"],
        actorUserId: "user-author",
      })
    ).resolves.toEqual(["user-mentioned"]);
  });
});

describe("createTeamNote", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.candidate.findFirst).mockResolvedValue(candidate as never);
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValueOnce([{ id: "user-mentioned" }] as never)
      .mockResolvedValue([
        {
          id: "user-mentioned",
          firstName: "Murr",
          lastName: "Akhtar",
          isActive: true,
        },
      ] as never);
    jest.mocked(prisma.note.create).mockResolvedValue(createdNote as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("creates a note without mentions", async () => {
    jest.mocked(prisma.note.create).mockResolvedValue({
      ...createdNote,
      mentions: [],
    } as never);

    const note = await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "General update",
      isPrivate: false,
      mentions: [],
    });

    expect(note.mentions).toEqual([]);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
    expect(safeNotifyTeamNoteAdded).toHaveBeenCalled();
  });

  it("creates a note with one mention and notifies the mentioned user", async () => {
    const note = await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "Please review this candidate",
      isPrivate: false,
      mentions: ["user-mentioned"],
    });

    expect(note.mentions).toEqual(["user-mentioned"]);
    expect(note.mentionUsers).toEqual([
      { userId: "user-mentioned", name: "Murr Akhtar" },
    ]);
    expect(prisma.notification.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            userId: "user-mentioned",
            type: "MENTION",
            title: "You were mentioned in a team note",
            message: "Mehreen Afzal mentioned you on Emily Chen.",
            link: "/candidates/candidate-1?section=notes&noteId=note-1",
            idempotencyKey: "team_note:mention:note-1:user-mentioned",
          }),
        ],
        skipDuplicates: true,
      })
    );
  });

  it("does not store mentions on private notes", async () => {
    jest.mocked(prisma.note.create).mockResolvedValue({
      ...createdNote,
      isPrivate: true,
      mentions: [],
    } as never);

    await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "Private note",
      isPrivate: true,
      mentions: ["user-mentioned"],
    });

    expect(prisma.user.findMany).not.toHaveBeenCalled();
    expect(prisma.note.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          mentions: [],
          isPrivate: true,
        }),
      })
    );
  });

  it("does not notify the author when they mention themselves", async () => {
    jest.mocked(prisma.user.findMany).mockReset();
    jest
      .mocked(prisma.user.findMany)
      .mockResolvedValueOnce([{ id: "user-author" }] as never)
      .mockResolvedValue([] as never);
    jest.mocked(prisma.note.create).mockResolvedValue({
      ...createdNote,
      mentions: [],
    } as never);

    const note = await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "Reminder to self",
      isPrivate: false,
      mentions: ["user-author"],
    });

    expect(note.mentions).toEqual([]);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("creates one mention relation and one notification for duplicate selections", async () => {
    await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "Please review this candidate",
      isPrivate: false,
      mentions: ["user-mentioned", "user-mentioned"],
    });

    expect(prisma.note.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          mentions: ["user-mentioned"],
        }),
      })
    );
    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
  });

  it("still saves the note when mention notification delivery fails", async () => {
    jest
      .mocked(prisma.notification.createMany)
      .mockRejectedValue(new Error("notification insert failed"));

    const note = await createTeamNote({
      organisationId: "org-1",
      authorId: "user-author",
      authorFirstName: "Mehreen",
      authorLastName: "Afzal",
      candidateId: "candidate-1",
      content: "Please review this candidate",
      isPrivate: false,
      mentions: ["user-mentioned"],
    });

    expect(note.id).toBe("note-1");
    expect(prisma.note.create).toHaveBeenCalled();
  });
});

describe("notifyTeamNoteMentions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "user-mentioned" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("uses a stable idempotency key per note and recipient", async () => {
    await notifyTeamNoteMentions({
      organisationId: "org-1",
      actorUserId: "user-author",
      actorFirstName: "Mehreen",
      actorLastName: "Afzal",
      candidateId: "candidate-1",
      candidateFirstName: "Emily",
      candidateLastName: "Chen",
      noteId: "note-1",
      mentionUserIds: ["user-mentioned"],
    });

    expect(buildTeamNoteMentionIdempotencyKey("note-1", "user-mentioned")).toBe(
      "team_note:mention:note-1:user-mentioned"
    );
  });
});

describe("mention helpers", () => {
  it("formats mention notification copy", () => {
    expect(
      formatTeamNoteMentionMessage({
        authorFirstName: "Mehreen",
        authorLastName: "Afzal",
        candidateFirstName: "Emily",
        candidateLastName: "Chen",
      })
    ).toBe("Mehreen Afzal mentioned you on Emily Chen.");
  });

  it("builds candidate profile links that focus team notes", () => {
    expect(buildTeamNotesCandidateLink("candidate-1", "note-1")).toBe(
      "/candidates/candidate-1?section=notes&noteId=note-1"
    );
  });
});

describe("safeNotifyTeamNoteMentions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("logs and suppresses notification errors", async () => {
    jest
      .mocked(prisma.user.findMany)
      .mockRejectedValue(new Error("db unavailable"));

    await expect(
      safeNotifyTeamNoteMentions({
        organisationId: "org-1",
        actorUserId: "user-author",
        actorFirstName: "Mehreen",
        actorLastName: "Afzal",
        candidateId: "candidate-1",
        candidateFirstName: "Emily",
        candidateLastName: "Chen",
        noteId: "note-1",
        mentionUserIds: ["user-mentioned"],
      })
    ).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalled();
  });
});

describe("createNotificationsForUsers mention payload", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.user.findMany).mockResolvedValue([{ id: "user-mentioned" }] as never);
    jest.mocked(prisma.notification.createMany).mockResolvedValue({ count: 1 });
  });

  it("creates one notification for one mentioned user", async () => {
    await createNotificationsForUsers({
      organisationId: "org-1",
      recipientUserIds: ["user-mentioned"],
      actorUserId: "user-author",
      type: "MENTION",
      category: "team_note",
      title: "You were mentioned in a team note",
      message: "Mehreen Afzal mentioned you on Emily Chen.",
      link: "/candidates/candidate-1?section=notes&noteId=note-1",
      metadata: {
        noteId: "note-1",
        candidateId: "candidate-1",
      },
      idempotencyKeyForRecipient: (recipientUserId) =>
        buildTeamNoteMentionIdempotencyKey("note-1", recipientUserId),
    });

    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
  });
});

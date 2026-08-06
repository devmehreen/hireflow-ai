jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import {
  enrichNotesWithMentions,
  filterNotesForViewer,
} from "@/features/notes/note-serializer";

const baseNote = {
  id: "note-1",
  content: "Shared update",
  mentions: ["user-mentioned"],
  isPrivate: false,
  authorId: "user-author",
  candidateId: "candidate-1",
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-01T10:00:00.000Z"),
  author: {
    id: "user-author",
    firstName: "Mehreen",
    lastName: "Afzal",
  },
};

describe("filterNotesForViewer", () => {
  it("returns shared notes to every viewer", () => {
    const notes = [
      { ...baseNote, isPrivate: false },
      { ...baseNote, id: "note-2", isPrivate: true, authorId: "user-other" },
    ];

    expect(filterNotesForViewer(notes, "user-viewer")).toEqual([
      { ...baseNote, isPrivate: false },
    ]);
  });

  it("returns private notes only to their author", () => {
    const notes = [{ ...baseNote, isPrivate: true, authorId: "user-author" }];

    expect(filterNotesForViewer(notes, "user-author")).toEqual(notes);
    expect(filterNotesForViewer(notes, "user-viewer")).toEqual([]);
  });
});

describe("enrichNotesWithMentions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("adds mentionUsers for every persisted mention ID", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([
      {
        id: "user-mentioned",
        firstName: "Murr",
        lastName: "Akhtar",
        isActive: true,
      },
    ] as never);

    const notes = await enrichNotesWithMentions([baseNote], "org-1");

    expect(notes).toEqual([
      expect.objectContaining({
        id: "note-1",
        mentions: ["user-mentioned"],
        mentionUsers: [{ userId: "user-mentioned", name: "Murr Akhtar" }],
      }),
    ]);
  });

  it("returns the same mention metadata for any authorised viewer", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([
      {
        id: "user-mentioned",
        firstName: "Murr",
        lastName: "Akhtar",
        isActive: true,
      },
    ] as never);

    const authorView = await enrichNotesWithMentions([baseNote], "org-1");
    const mentionedView = await enrichNotesWithMentions([baseNote], "org-1");
    const collaboratorView = await enrichNotesWithMentions([baseNote], "org-1");

    expect(authorView[0]?.mentionUsers).toEqual([
      { userId: "user-mentioned", name: "Murr Akhtar" },
    ]);
    expect(mentionedView[0]?.mentionUsers).toEqual(authorView[0]?.mentionUsers);
    expect(collaboratorView[0]?.mentionUsers).toEqual(authorView[0]?.mentionUsers);
  });

  it("uses a safe fallback label for deleted or inactive members", async () => {
    jest.mocked(prisma.user.findMany).mockResolvedValue([] as never);

    const notes = await enrichNotesWithMentions([baseNote], "org-1");

    expect(notes[0]?.mentionUsers).toEqual([
      { userId: "user-mentioned", name: "Former member" },
    ]);
  });
});

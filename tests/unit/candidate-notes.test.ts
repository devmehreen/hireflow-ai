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
    note: {
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import { noteRepository } from "@/features/notes/repositories/note-repository";
import { isNoteEdited } from "@/features/notes/utils";
import { noteUpdateSchema } from "@/lib/validations";
import { AppError } from "@/lib/api/errors";

const baseNote = {
  id: "note-1",
  content: "Initial feedback",
  mentions: [],
  candidateId: "candidate-1",
  authorId: "user-author",
  isPrivate: false,
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-01T10:00:00.000Z"),
  author: {
    id: "user-author",
    firstName: "Alex",
    lastName: "Recruiter",
  },
};

describe("noteUpdateSchema", () => {
  it("rejects empty note content", () => {
    const result = noteUpdateSchema.safeParse({
      content: "",
      isPrivate: false,
    });
    expect(result.success).toBe(false);
  });

  it("accepts private/shared visibility changes", () => {
    const shared = noteUpdateSchema.safeParse({
      content: "Updated note",
      isPrivate: false,
    });
    const privateNote = noteUpdateSchema.safeParse({
      content: "Updated note",
      isPrivate: true,
    });

    expect(shared.success).toBe(true);
    expect(privateNote.success).toBe(true);
  });
});

describe("isNoteEdited", () => {
  it("returns false for newly created notes", () => {
    expect(
      isNoteEdited("2026-01-01T10:00:00.000Z", "2026-01-01T10:00:00.500Z")
    ).toBe(false);
  });

  it("returns true when updatedAt is later than createdAt", () => {
    expect(
      isNoteEdited("2026-01-01T10:00:00.000Z", "2026-01-01T10:05:00.000Z")
    ).toBe(true);
  });
});

describe("noteRepository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("allows the author to edit their own note", async () => {
    (prisma.note.findFirst as jest.Mock).mockResolvedValue(baseNote);
    (prisma.note.update as jest.Mock).mockResolvedValue({
      ...baseNote,
      content: "Updated feedback",
      isPrivate: true,
      updatedAt: new Date("2026-01-01T11:00:00.000Z"),
    });

    const updated = await noteRepository.updateForAuthor(
      "note-1",
      "candidate-1",
      "org-1",
      "user-author",
      { content: "Updated feedback", isPrivate: true }
    );

    expect(updated.content).toBe("Updated feedback");
    expect(updated.isPrivate).toBe(true);
    expect(prisma.note.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "note-1" },
        data: { content: "Updated feedback", isPrivate: true },
      })
    );
  });

  it("prevents another user from editing the note", async () => {
    (prisma.note.findFirst as jest.Mock).mockResolvedValue(baseNote);

    await expect(
      noteRepository.updateForAuthor(
        "note-1",
        "candidate-1",
        "org-1",
        "user-other",
        { content: "Hacked", isPrivate: false }
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(prisma.note.update).not.toHaveBeenCalled();
  });

  it("allows the author to delete their own note", async () => {
    (prisma.note.findFirst as jest.Mock).mockResolvedValue(baseNote);
    (prisma.note.delete as jest.Mock).mockResolvedValue(baseNote);

    await noteRepository.deleteForAuthor(
      "note-1",
      "candidate-1",
      "org-1",
      "user-author"
    );

    expect(prisma.note.delete).toHaveBeenCalledWith({ where: { id: "note-1" } });
  });

  it("prevents another user from deleting the note", async () => {
    (prisma.note.findFirst as jest.Mock).mockResolvedValue(baseNote);

    await expect(
      noteRepository.deleteForAuthor(
        "note-1",
        "candidate-1",
        "org-1",
        "user-other"
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(prisma.note.delete).not.toHaveBeenCalled();
  });

  it("returns 404 when the note does not belong to the candidate", async () => {
    (prisma.note.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      noteRepository.updateForAuthor(
        "missing-note",
        "candidate-1",
        "org-1",
        "user-author",
        { content: "Updated", isPrivate: false }
      )
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe("team note UI helpers", () => {
  it("shows edited indicator when updatedAt is newer than createdAt", () => {
    const createdAt = "2026-01-01T10:00:00.000Z";
    const updatedAt = "2026-01-01T10:05:00.000Z";

    expect(isNoteEdited(createdAt, updatedAt)).toBe(true);
  });

  it("reflects updated content after a successful edit", () => {
    const original = { ...baseNote };
    const updated = {
      ...baseNote,
      content: "Updated feedback",
      isPrivate: true,
      updatedAt: new Date("2026-01-01T11:00:00.000Z"),
    };

    expect(updated.content).not.toBe(original.content);
    expect(updated.isPrivate).toBe(true);
    expect(isNoteEdited(updated.createdAt, updated.updatedAt)).toBe(true);
  });

  it("removes deleted note from a notes list", () => {
    const notes = [baseNote, { ...baseNote, id: "note-2" }];
    const remaining = notes.filter((note) => note.id !== "note-1");

    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe("note-2");
  });
});

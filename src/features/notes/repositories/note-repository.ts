import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api/errors";

export interface NoteUpdateInput {
  content: string;
  isPrivate: boolean;
}

export class NoteRepository {
  private async findNoteInOrganisation(
    noteId: string,
    candidateId: string,
    organisationId: string
  ) {
    const note = await prisma.note.findFirst({
      where: {
        id: noteId,
        candidateId,
        candidate: { organisationId },
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!note) {
      throw new AppError("Note not found", 404);
    }

    return note;
  }

  async updateForAuthor(
    noteId: string,
    candidateId: string,
    organisationId: string,
    authorId: string,
    data: NoteUpdateInput
  ) {
    const existing = await this.findNoteInOrganisation(
      noteId,
      candidateId,
      organisationId
    );

    if (existing.authorId !== authorId) {
      throw new AppError("You can only edit notes you created", 403);
    }

    return prisma.note.update({
      where: { id: noteId },
      data: {
        content: data.content,
        isPrivate: data.isPrivate,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async deleteForAuthor(
    noteId: string,
    candidateId: string,
    organisationId: string,
    authorId: string
  ) {
    const existing = await this.findNoteInOrganisation(
      noteId,
      candidateId,
      organisationId
    );

    if (existing.authorId !== authorId) {
      throw new AppError("You can only delete notes you created", 403);
    }

    await prisma.note.delete({ where: { id: noteId } });
  }
}

export const noteRepository = new NoteRepository();

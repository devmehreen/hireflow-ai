import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { noteUpdateSchema } from "@/lib/validations";
import { noteRepository } from "@/features/notes/repositories/note-repository";
import { serializeNoteForResponse } from "@/features/notes/note-serializer";

type RouteContext = {
  params: Promise<{ id: string; noteId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id: candidateId, noteId } = await context.params;
    const body = await request.json();
    const parsed = noteUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updatedNote = await noteRepository.updateForAuthor(
      noteId,
      candidateId,
      auth.session.user.organisationId,
      auth.session.user.id,
      parsed.data
    );

    const note = await serializeNoteForResponse(
      updatedNote,
      auth.session.user.organisationId
    );

    return NextResponse.json({ note });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id: candidateId, noteId } = await context.params;

    await noteRepository.deleteForAuthor(
      noteId,
      candidateId,
      auth.session.user.organisationId,
      auth.session.user.id
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError, AppError } from "@/lib/api/errors";
import { noteCreateSchema, noteFilterSchema } from "@/lib/validations";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = noteFilterSchema.safeParse(
      Object.fromEntries(searchParams)
    );

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const candidate = await prisma.candidate.findFirst({
      where: {
        id: parsed.data.candidateId,
        organisationId: auth.session.user.organisationId,
      },
    });

    if (!candidate) {
      throw new AppError("Candidate not found", 404);
    }

    const notes = await prisma.note.findMany({
      where: {
        candidateId: parsed.data.candidateId,
        OR: [
          { isPrivate: false },
          { authorId: auth.session.user.id },
        ],
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ notes });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = noteCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const candidate = await prisma.candidate.findFirst({
      where: {
        id: parsed.data.candidateId,
        organisationId: auth.session.user.organisationId,
      },
    });

    if (!candidate) {
      throw new AppError("Candidate not found", 404);
    }

    const note = await prisma.note.create({
      data: {
        content: parsed.data.content,
        mentions: parsed.data.mentions,
        isPrivate: parsed.data.isPrivate,
        candidateId: parsed.data.candidateId,
        authorId: auth.session.user.id,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (parsed.data.mentions.length > 0) {
      const mentionedUsers = await prisma.user.findMany({
        where: {
          id: { in: parsed.data.mentions },
          organisationId: auth.session.user.organisationId,
        },
        select: { id: true },
      });

      if (mentionedUsers.length > 0) {
        await prisma.notification.createMany({
          data: mentionedUsers.map((user) => ({
            userId: user.id,
            organisationId: auth.session.user.organisationId,
            type: "MENTION",
            title: "You were mentioned in a note",
            message: `${auth.session.user.firstName} ${auth.session.user.lastName} mentioned you on ${candidate.firstName} ${candidate.lastName}`,
            link: `/candidates/${candidate.id}`,
            metadata: { noteId: note.id, candidateId: candidate.id },
          })),
        });
      }
    }

    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

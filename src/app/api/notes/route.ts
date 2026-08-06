import { NextResponse } from "next/server";

import { prisma } from "@/lib/db/prisma";

import { requireApiPermission } from "@/lib/api/auth";

import { handleApiError, AppError } from "@/lib/api/errors";

import { noteCreateSchema, noteFilterSchema } from "@/lib/validations";

import { createTeamNote } from "@/features/notes/note-service";

import {

  enrichNotesWithMentions,

  filterNotesForViewer,

} from "@/features/notes/note-serializer";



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



    const visibleNotes = filterNotesForViewer(

      notes,

      auth.session.user.id

    );

    const serializedNotes = await enrichNotesWithMentions(

      visibleNotes,

      auth.session.user.organisationId

    );



    return NextResponse.json({ notes: serializedNotes });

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



    const note = await createTeamNote({

      organisationId: auth.session.user.organisationId,

      authorId: auth.session.user.id,

      authorFirstName: auth.session.user.firstName,

      authorLastName: auth.session.user.lastName,

      candidateId: parsed.data.candidateId,

      content: parsed.data.content,

      isPrivate: parsed.data.isPrivate,

      mentions: parsed.data.mentions,

    });



    return NextResponse.json({ note }, { status: 201 });

  } catch (error) {

    return handleApiError(error);

  }

}



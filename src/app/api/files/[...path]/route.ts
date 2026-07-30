import { NextResponse } from "next/server";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import { getFileBuffer } from "@/lib/storage/index";
import { prisma } from "@/lib/db/prisma";

interface RouteParams {
  params: Promise<{ path: string[] }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { path: pathSegments } = await params;
    const storageKey = pathSegments.join("/");

    if (!storageKey.startsWith("cvs/")) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const parts = storageKey.split("/");
    const organisationId = parts[1];
    const candidateId = parts[2];

    if (organisationId !== session.user.organisationId) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 403 });
    }

    const document = await prisma.document.findFirst({
      where: {
        candidateId,
        storageKey,
        candidate: { organisationId },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const buffer = await getFileBuffer(storageKey);
    const safeName = path.basename(document.fileName);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}

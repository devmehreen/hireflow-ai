import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { interviewFilterSchema, interviewSchema } from "@/lib/validations";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = interviewFilterSchema.safeParse(
      Object.fromEntries(searchParams)
    );

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await interviewRepository.list(
      auth.session.user.organisationId,
      {
        ...parsed.data,
        from: parsed.data.from ? new Date(parsed.data.from) : undefined,
        to: parsed.data.to ? new Date(parsed.data.to) : undefined,
      }
    );

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("SCHEDULE_INTERVIEWS");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = interviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const interview = await interviewRepository.create(
      parsed.data,
      auth.session.user.organisationId,
      auth.session.user.id
    );

    return NextResponse.json({ interview }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

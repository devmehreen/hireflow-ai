import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { interviewUpdateSchema } from "@/lib/validations";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await params;
    const interview = await interviewRepository.findById(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("SCHEDULE_INTERVIEWS");
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = await request.json();
    const parsed = interviewUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const interview = await interviewRepository.update(
      id,
      auth.session.user.organisationId,
      parsed.data
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("SCHEDULE_INTERVIEWS");
    if (auth.error) return auth.error;

    const { id } = await params;
    await interviewRepository.delete(id, auth.session.user.organisationId);

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}

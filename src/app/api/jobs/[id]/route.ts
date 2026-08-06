import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError, handleApiError } from "@/lib/api/errors";
import { jobUpdateSchema } from "@/lib/validations";
import { jobRepository } from "@/features/jobs/repositories/job-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("VIEW_JOBS");
    if (auth.error) return auth.error;

    const { id } = await params;
    const job = await jobRepository.findById(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ job });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_JOBS");
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = await request.json();
    const parsed = jobUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const job = await jobRepository.update(
      id,
      auth.session.user.organisationId,
      parsed.data
    );

    return NextResponse.json({ job });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_JOBS");
    if (auth.error) return auth.error;

    const { id } = await params;
    await jobRepository.delete(id, auth.session.user.organisationId);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("[api/jobs/[id]] DELETE error:", error);
    }
    return handleApiError(error);
  }
}

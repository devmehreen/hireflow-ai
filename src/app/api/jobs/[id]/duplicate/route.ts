import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { jobRepository } from "@/features/jobs/repositories/job-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_JOBS");
    if (auth.error) return auth.error;

    const { id } = await params;
    const job = await jobRepository.duplicate(
      id,
      auth.session.user.organisationId,
      auth.session.user.id
    );

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

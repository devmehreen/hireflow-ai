import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { applicationRepository } from "@/features/applications/repositories/application-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await params;
    const application = await applicationRepository.analyze(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ application });
  } catch (error) {
    return handleApiError(error);
  }
}

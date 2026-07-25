import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { stageChangeSchema } from "@/lib/validations";
import { applicationRepository } from "@/features/applications/repositories/application-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_PIPELINE");
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = await request.json();
    const parsed = stageChangeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const application = await applicationRepository.moveStage(
      id,
      auth.session.user.organisationId,
      parsed.data.stage,
      auth.session.user.id,
      parsed.data.note
    );

    return NextResponse.json({ application });
  } catch (error) {
    return handleApiError(error);
  }
}

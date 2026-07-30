import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import {
  candidateStageChangeSchema,
  candidateUpdateSchema,
} from "@/lib/validations";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await params;
    const candidate = await candidateRepository.findById(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ candidate });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = await request.json();

    if (body.currentStage && Object.keys(body).length === 1) {
      const stageParsed = candidateStageChangeSchema.safeParse(body);
      if (!stageParsed.success) {
        return NextResponse.json(
          { error: "Invalid stage value." },
          { status: 400 }
        );
      }
      const candidate = await candidateRepository.updateStage(
        id,
        auth.session.user.organisationId,
        stageParsed.data.currentStage
      );
      return NextResponse.json({ candidate });
    }

    const parsed = candidateUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const candidate = await candidateRepository.update(
      id,
      auth.session.user.organisationId,
      parsed.data
    );

    return NextResponse.json({ candidate });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await params;
    await candidateRepository.delete(id, auth.session.user.organisationId);

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}

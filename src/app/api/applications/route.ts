import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { applicationFilterSchema } from "@/lib/validations";
import { applicationRepository } from "@/features/applications/repositories/application-repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = applicationFilterSchema.safeParse(
      Object.fromEntries(searchParams)
    );

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await applicationRepository.list(
      auth.session.user.organisationId,
      parsed.data
    );

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

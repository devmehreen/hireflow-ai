import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { organisationNameUpdateSchema } from "@/lib/validations/organisation";
import { updateOrganisationName } from "@/features/organisations/organisation-service";

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiPermission("MANAGE_SETTINGS");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = organisationNameUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const organisation = await updateOrganisationName(
      auth.session.user.organisationId,
      auth.session.user.id,
      parsed.data
    );

    return NextResponse.json({ organisation });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/organisation] PATCH failed:", error);
    } else {
      console.error("[api/organisation] PATCH failed");
    }
    return handleApiError(error);
  }
}

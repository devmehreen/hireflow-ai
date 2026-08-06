import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { updateMemberSchema } from "@/lib/validations/members";
import {
  removeOrganisationMember,
  updateOrganisationMember,
} from "@/features/members/member-service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const member = await updateOrganisationMember(
      auth.session.user.organisationId,
      {
        id: auth.session.user.id,
        role: auth.session.user.role,
      },
      id,
      parsed.data
    );

    return NextResponse.json({ member });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members/[id]] PATCH failed:", error);
    } else {
      console.error("[api/members/[id]] PATCH failed");
    }
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const { id } = await context.params;

    await removeOrganisationMember(
      auth.session.user.organisationId,
      {
        id: auth.session.user.id,
        role: auth.session.user.role,
      },
      id
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members/[id]] DELETE failed:", error);
    } else {
      console.error("[api/members/[id]] DELETE failed");
    }
    return handleApiError(error);
  }
}

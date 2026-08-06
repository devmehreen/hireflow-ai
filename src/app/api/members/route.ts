import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { inviteMemberSchema } from "@/lib/validations/members";
import { listOrganisationMembers } from "@/features/members/member-service";
import { createMemberInvitation } from "@/features/members/invitation-service";

export async function GET() {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const payload = await listOrganisationMembers(
      auth.session.user.organisationId
    );

    return NextResponse.json(payload);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members] GET failed:", error);
    } else {
      console.error("[api/members] GET failed");
    }
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = inviteMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createMemberInvitation(
      auth.session.user.organisationId,
      {
        id: auth.session.user.id,
        role: auth.session.user.role,
        firstName: auth.session.user.firstName,
        lastName: auth.session.user.lastName,
      },
      parsed.data
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members] POST failed:", error);
    } else {
      console.error("[api/members] POST failed");
    }
    return handleApiError(error);
  }
}

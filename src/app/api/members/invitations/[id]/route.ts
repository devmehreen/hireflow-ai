import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import {
  resendMemberInvitation,
  revokeMemberInvitation,
} from "@/features/members/invitation-service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const { id } = await context.params;

    await revokeMemberInvitation(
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
      console.error("[api/members/invitations/[id]] DELETE failed:", error);
    } else {
      console.error("[api/members/invitations/[id]] DELETE failed");
    }
    return handleApiError(error);
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    const { id } = await context.params;

    const result = await resendMemberInvitation(
      auth.session.user.organisationId,
      {
        id: auth.session.user.id,
        role: auth.session.user.role,
        firstName: auth.session.user.firstName,
        lastName: auth.session.user.lastName,
      },
      id
    );

    return NextResponse.json(result);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members/invitations/[id]] POST failed:", error);
    } else {
      console.error("[api/members/invitations/[id]] POST failed");
    }
    return handleApiError(error);
  }
}

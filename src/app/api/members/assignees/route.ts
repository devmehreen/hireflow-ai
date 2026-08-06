import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { canPerformAny } from "@/lib/auth/permissions";
import { listAssignableMembers } from "@/features/members/member-service";

export async function GET() {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    if (
      !canPerformAny(auth.session.user.role, [
        "SCHEDULE_INTERVIEWS",
        "MANAGE_CANDIDATES",
      ])
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const members = await listAssignableMembers(auth.session.user.organisationId);

    return NextResponse.json({ members });
  } catch (error) {
    return handleApiError(error);
  }
}

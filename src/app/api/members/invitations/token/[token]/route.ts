import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { getInvitationPreview } from "@/features/members/invitation-service";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    const invitation = await getInvitationPreview(token);
    return NextResponse.json({ invitation });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members/invitations/token] GET failed:", error);
    } else {
      console.error("[api/members/invitations/token] GET failed");
    }
    return handleApiError(error);
  }
}

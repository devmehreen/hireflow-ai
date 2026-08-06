import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { acceptInvitationSchema } from "@/lib/validations/members";
import { acceptMemberInvitation } from "@/features/members/invitation-service";

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = acceptInvitationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const member = await acceptMemberInvitation({
      token: parsed.data.token,
      userId: auth.session.user.id,
      userEmail: auth.session.user.email,
    });

    return NextResponse.json({ member });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/members/invitations/accept] POST failed:", error);
    } else {
      console.error("[api/members/invitations/accept] POST failed");
    }
    return handleApiError(error);
  }
}

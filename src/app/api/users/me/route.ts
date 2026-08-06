import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { profileUpdateSchema } from "@/lib/validations/profile";
import { updateUserProfile } from "@/features/users/user-profile-service";

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const user = await updateUserProfile(auth.session.user.id, parsed.data);

    return NextResponse.json({ user });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/users/me] PATCH failed:", error);
    } else {
      console.error("[api/users/me] PATCH failed");
    }
    return handleApiError(error);
  }
}

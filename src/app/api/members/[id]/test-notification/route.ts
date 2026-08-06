import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError, AppError } from "@/lib/api/errors";
import { notifyDevelopmentTestNotification } from "@/lib/notifications/targeted-notifications";
import { prisma } from "@/lib/db/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    if (process.env.NODE_ENV === "production") {
      throw new AppError("Not found", 404);
    }

    const auth = await requireApiPermission("MANAGE_USERS");
    if (auth.error) return auth.error;

    if (
      auth.session.user.role !== UserRole.OWNER &&
      auth.session.user.role !== UserRole.HR_ADMIN
    ) {
      throw new AppError("You do not have permission to send test notifications", 403);
    }

    const { id } = await context.params;

    const recipient = await prisma.user.findFirst({
      where: {
        id,
        organisationId: auth.session.user.organisationId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!recipient) {
      throw new AppError("Member not found", 404);
    }

    const created = await notifyDevelopmentTestNotification({
      organisationId: auth.session.user.organisationId,
      recipientUserId: recipient.id,
      actorUserId: auth.session.user.id,
    });

    return NextResponse.json({ created });
  } catch (error) {
    return handleApiError(error);
  }
}

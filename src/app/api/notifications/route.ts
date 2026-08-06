import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/api/auth";
import { handleApiError, AppError } from "@/lib/api/errors";
import { notificationUpdateSchema } from "@/lib/validations";
import { dedupeNotificationsById } from "@/lib/notifications/dedupe-notifications";

export async function GET(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const limit = Math.min(Number(searchParams.get("limit") ?? 50), 100);

    const notifications = dedupeNotificationsById(
      await prisma.notification.findMany({
        where: {
          userId: auth.session.user.id,
          organisationId: auth.session.user.organisationId,
          ...(unreadOnly && { isRead: false }),
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      })
    );

    const unreadCount = await prisma.notification.count({
      where: {
        userId: auth.session.user.id,
        organisationId: auth.session.user.organisationId,
        isRead: false,
      },
    });

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = notificationUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { ids, markAll } = parsed.data;

    if (!markAll && (!ids || ids.length === 0)) {
      throw new AppError("Provide notification ids or set markAll to true", 400);
    }

    const where = {
      userId: auth.session.user.id,
      organisationId: auth.session.user.organisationId,
      ...(markAll ? {} : { id: { in: ids } }),
    };

    const result = await prisma.notification.updateMany({
      where,
      data: { isRead: true },
    });

    return NextResponse.json({ updated: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}

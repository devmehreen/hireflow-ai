import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { analyticsRepository } from "@/features/analytics/repositories/analytics-repository";

export async function GET() {
  try {
    const auth = await requireApiPermission("VIEW_ANALYTICS");
    if (auth.error) return auth.error;

    const widgets = await analyticsRepository.getDashboardWidgets(
      auth.session.user.organisationId
    );

    return NextResponse.json(widgets);
  } catch (error) {
    return handleApiError(error);
  }
}

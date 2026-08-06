import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { analyticsRepository } from "@/features/analytics/repositories/analytics-repository";

export async function GET() {
  try {
    const auth = await requireApiPermission("VIEW_ANALYTICS");
    if (auth.error) return auth.error;

    const [stats, nextHiringDeadline, timeToHire] = await Promise.all([
      analyticsRepository.getDashboardStats(auth.session.user.organisationId),
      analyticsRepository.getNextHiringDeadline(auth.session.user.organisationId),
      analyticsRepository.getTimeToHire(auth.session.user.organisationId),
    ]);

    return NextResponse.json({ ...stats, nextHiringDeadline, timeToHire });
  } catch (error) {
    return handleApiError(error);
  }
}

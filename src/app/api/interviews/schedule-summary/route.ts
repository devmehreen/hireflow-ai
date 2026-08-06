import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";

export async function GET() {
  try {
    const auth = await requireApiPermission("VIEW_INTERVIEWS");
    if (auth.error) return auth.error;

    const summary = await interviewRepository.getScheduleSummary(
      auth.session.user.organisationId,
      { upcomingLimit: 50 }
    );

    return NextResponse.json({
      timezone: summary.timezone,
      interviewsToday: summary.interviewsToday,
      upcomingInterviews: summary.upcomingInterviews,
      calendarRange: {
        from: summary.calendarRange.start.toISOString(),
        to: summary.calendarRange.end.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

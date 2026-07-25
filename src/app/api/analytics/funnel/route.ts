import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { funnelFilterSchema } from "@/lib/validations";
import { analyticsRepository } from "@/features/analytics/repositories/analytics-repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_ANALYTICS");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = funnelFilterSchema.safeParse(
      Object.fromEntries(searchParams)
    );

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const funnel = await analyticsRepository.getFunnelData(
      auth.session.user.organisationId,
      {
        jobId: parsed.data.jobId,
        from: parsed.data.from ? new Date(parsed.data.from) : undefined,
        to: parsed.data.to ? new Date(parsed.data.to) : undefined,
      }
    );

    return NextResponse.json(funnel);
  } catch (error) {
    return handleApiError(error);
  }
}

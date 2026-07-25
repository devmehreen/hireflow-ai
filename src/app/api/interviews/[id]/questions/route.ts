import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiPermission("SCHEDULE_INTERVIEWS");
    if (auth.error) return auth.error;

    const { id } = await params;
    const interview = await interviewRepository.generateQuestions(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

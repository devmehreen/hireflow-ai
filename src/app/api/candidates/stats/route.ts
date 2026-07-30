import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";

export async function GET() {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const stats = await candidateRepository.getStats(
      auth.session.user.organisationId
    );

    return NextResponse.json(stats);
  } catch (error) {
    return handleApiError(error);
  }
}

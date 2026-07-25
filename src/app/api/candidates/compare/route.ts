import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { compareCandidatesSchema } from "@/lib/validations";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = compareCandidatesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await candidateRepository.compare(
      auth.session.user.organisationId,
      parsed.data.candidateIds,
      parsed.data.jobId
    );

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

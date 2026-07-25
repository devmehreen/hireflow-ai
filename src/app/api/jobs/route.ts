import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { jobFilterSchema, jobSchema } from "@/lib/validations";
import { jobRepository } from "@/features/jobs/repositories/job-repository";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_JOBS");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = jobFilterSchema.safeParse(Object.fromEntries(searchParams));

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await jobRepository.list(
      auth.session.user.organisationId,
      parsed.data
    );

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("MANAGE_JOBS");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = jobSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const job = await jobRepository.create(
      parsed.data,
      auth.session.user.organisationId,
      auth.session.user.id
    );

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

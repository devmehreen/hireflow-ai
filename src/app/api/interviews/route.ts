import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { interviewCreateSchema, interviewFilterSchema } from "@/lib/validations";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";
import { notifyAfterInterviewCreated } from "@/features/interviews/interview-notification-service";
import { safeNotify } from "@/lib/notifications/targeted-notifications";
import { buildInterviewCreateIdempotencyKey } from "@/lib/interviews/idempotency-keys";
import {
  INTERVIEW_CREATE_CALL_SITES,
  logInterviewCreate,
} from "@/lib/interviews/interview-create-log";

export async function GET(request: Request) {
  try {
    const auth = await requireApiPermission("VIEW_INTERVIEWS");
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const parsed = interviewFilterSchema.safeParse(
      Object.fromEntries(searchParams)
    );

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await interviewRepository.list(
      auth.session.user.organisationId,
      {
        ...parsed.data,
        activeOnly: parsed.data.activeOnly,
        from: parsed.data.from ? new Date(parsed.data.from) : undefined,
        to: parsed.data.to ? new Date(parsed.data.to) : undefined,
      }
    );

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireApiPermission("SCHEDULE_INTERVIEWS");
    if (auth.error) return auth.error;

    const body = await request.json();
    const parsed = interviewCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const idempotencyKey = buildInterviewCreateIdempotencyKey(
      auth.session.user.organisationId,
      parsed.data.requestId
    );

    logInterviewCreate({
      phase: "server-received",
      callSite: INTERVIEW_CREATE_CALL_SITES.API_POST,
      correlationId: parsed.data.requestId,
      requestId: parsed.data.requestId,
      idempotencyKey,
      applicationId: parsed.data.applicationId,
      scheduledAt: parsed.data.scheduledAt,
      organisationId: auth.session.user.organisationId,
      userId: auth.session.user.id,
    });

    const { interview, created } = await interviewRepository.create(
      parsed.data,
      auth.session.user.organisationId,
      auth.session.user.id
    );

    logInterviewCreate({
      phase: "server-result",
      callSite: INTERVIEW_CREATE_CALL_SITES.API_POST,
      correlationId: parsed.data.requestId,
      requestId: parsed.data.requestId,
      idempotencyKey: interview.idempotencyKey,
      interviewId: interview.id,
      created,
      organisationId: auth.session.user.organisationId,
      userId: auth.session.user.id,
    });

    if (created) {
      const timezone = await interviewRepository.getOrganisationTimezone(
        auth.session.user.organisationId
      );

      safeNotify(
        notifyAfterInterviewCreated({
          interview,
          organisationId: auth.session.user.organisationId,
          actorUserId: auth.session.user.id,
          timezone,
        })
      );
    }

    return NextResponse.json({ interview, created }, { status: created ? 201 : 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

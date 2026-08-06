import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { requireApiAuth } from "@/lib/api/auth";
import { handleApiError, AppError } from "@/lib/api/errors";
import { hasPermission } from "@/lib/auth/permissions";
import { interviewUpdateSchema } from "@/lib/validations";
import { interviewRepository } from "@/features/interviews/repositories/interview-repository";
import {
  canCancelInterview,
  canEditInterview,
} from "@/features/interviews/interview-access";
import {
  notifyAfterInterviewCancelled,
  notifyAfterInterviewUpdated,
} from "@/features/interviews/interview-notification-service";
import { safeNotify } from "@/lib/notifications/targeted-notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    if (!hasPermission(auth.session.user.role, "VIEW_INTERVIEWS")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const interview = await interviewRepository.findById(
      id,
      auth.session.user.organisationId
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = await request.json();
    const parsed = interviewUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const isCancellation = parsed.data.status === "CANCELLED";

    if (isCancellation) {
      if (!hasPermission(auth.session.user.role, "CANCEL_INTERVIEWS")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (!hasPermission(auth.session.user.role, "EDIT_INTERVIEWS")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existing = await interviewRepository.findById(
      id,
      auth.session.user.organisationId
    );

    const accessRecord = {
      status: existing.status,
      assigneeId: existing.assigneeId,
      createdById: existing.createdById,
    };

    if (isCancellation && existing.status === "CANCELLED") {
      return NextResponse.json({ interview: existing });
    }

    if (isCancellation) {
      if (!canCancelInterview(auth.session.user.role, auth.session.user.id, accessRecord)) {
        throw new AppError("You do not have permission to cancel this interview", 403);
      }
    } else if (
      !canEditInterview(auth.session.user.role, auth.session.user.id, accessRecord)
    ) {
      throw new AppError("You do not have permission to edit this interview", 403);
    }

    if (
      auth.session.user.role === UserRole.INTERVIEWER &&
      parsed.data.assigneeId !== undefined &&
      (parsed.data.assigneeId || null) !== existing.assigneeId
    ) {
      throw new AppError("You do not have permission to reassign this interview", 403);
    }

    const interview = await interviewRepository.update(
      id,
      auth.session.user.organisationId,
      parsed.data
    );

    const timezone = await interviewRepository.getOrganisationTimezone(
      auth.session.user.organisationId
    );

    safeNotify(
      notifyAfterInterviewUpdated({
        existing,
        updated: interview,
        updates: parsed.data,
        organisationId: auth.session.user.organisationId,
        actorUserId: auth.session.user.id,
        timezone,
      })
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireApiAuth();
    if (auth.error) return auth.error;

    if (!hasPermission(auth.session.user.role, "CANCEL_INTERVIEWS")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const existing = await interviewRepository.findById(
      id,
      auth.session.user.organisationId
    );

    if (existing.status === "CANCELLED") {
      return NextResponse.json({ interview: existing });
    }

    if (
      !canCancelInterview(auth.session.user.role, auth.session.user.id, {
        status: existing.status,
        assigneeId: existing.assigneeId,
        createdById: existing.createdById,
      })
    ) {
      throw new AppError("You do not have permission to cancel this interview", 403);
    }

    const interview = await interviewRepository.update(
      id,
      auth.session.user.organisationId,
      { status: "CANCELLED" }
    );

    const timezone = await interviewRepository.getOrganisationTimezone(
      auth.session.user.organisationId
    );

    safeNotify(
      notifyAfterInterviewCancelled({
        existing,
        updated: interview,
        organisationId: auth.session.user.organisationId,
        actorUserId: auth.session.user.id,
        timezone,
      })
    );

    return NextResponse.json({ interview });
  } catch (error) {
    return handleApiError(error);
  }
}

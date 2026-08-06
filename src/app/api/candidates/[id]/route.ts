import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { AppError, handleApiError } from "@/lib/api/errors";
import {
  candidateStageChangeSchema,
  candidateUpdateSchema,
} from "@/lib/validations";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import {
  candidateNotificationName,
  notifyOrganisationActivity,
} from "@/lib/notifications/activity-notifications";
import { fireActivityNotification } from "@/lib/notifications/fire";
import { pipelineStageLabel } from "@/lib/utils";
import {
  enrichNotesWithMentions,
  filterNotesForViewer,
} from "@/features/notes/note-serializer";

type RouteContext = { params: Promise<{ id: string }> };

function logCandidateAccess(context: {
  candidateId: string;
  organisationId: string;
  found: boolean;
  method: string;
  error?: unknown;
}) {
  const payload: Record<string, unknown> = {
    candidateId: context.candidateId,
    organisationId: context.organisationId,
    found: context.found,
    method: context.method,
  };

  if (context.error instanceof Error) {
    payload.errorName = context.error.name;
    payload.errorMessage = context.error.message;
  } else if (context.error !== undefined) {
    payload.error = "unknown";
  }

  console.info("[api/candidates/[id]]", payload);
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("VIEW_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const organisationId = auth.session.user.organisationId;

    try {
      const candidate = await candidateRepository.findById(id, organisationId);
      const visibleNotes = filterNotesForViewer(
        candidate.notes,
        auth.session.user.id
      );
      const serializedNotes = await enrichNotesWithMentions(
        visibleNotes,
        organisationId
      );
      logCandidateAccess({
        candidateId: id,
        organisationId,
        found: true,
        method: "GET",
      });
      return NextResponse.json({
        candidate: {
          ...candidate,
          notes: serializedNotes,
        },
      });
    } catch (error) {
      logCandidateAccess({
        candidateId: id,
        organisationId,
        found: false,
        method: "GET",
        error,
      });
      throw error;
    }
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("[api/candidates/[id]] GET database error:", error);
    }
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("MANAGE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const organisationId = auth.session.user.organisationId;
    const body = await request.json();

    const stageOnly = candidateStageChangeSchema.safeParse(body);
    if (stageOnly.success && Object.keys(body as object).length === 1) {
      const existing = await candidateRepository.findById(id, organisationId);
      const candidate = await candidateRepository.updateStage(
        id,
        organisationId,
        stageOnly.data.currentStage
      );
      if (existing.currentStage !== stageOnly.data.currentStage) {
        const name = candidateNotificationName(candidate);
        fireActivityNotification(
          notifyOrganisationActivity({
            organisationId,
            actorUserId: auth.session.user.id,
            channel: "STAGE_CHANGED",
            category: "stage_changed",
            title: "Candidate stage updated",
            message: `${name} moved to ${pipelineStageLabel(stageOnly.data.currentStage)}`,
            candidateId: id,
            extraMetadata: { stage: stageOnly.data.currentStage },
          })
        );
      }
      logCandidateAccess({
        candidateId: id,
        organisationId,
        found: true,
        method: "PATCH",
      });
      return NextResponse.json({ candidate });
    }

    const parsed = candidateUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existing =
      parsed.data.currentStage !== undefined
        ? await candidateRepository.findById(id, organisationId)
        : null;

    const candidate = await candidateRepository.update(
      id,
      organisationId,
      parsed.data
    );

    if (
      existing &&
      parsed.data.currentStage &&
      existing.currentStage !== parsed.data.currentStage
    ) {
      const name = candidateNotificationName(candidate);
      fireActivityNotification(
        notifyOrganisationActivity({
          organisationId,
          actorUserId: auth.session.user.id,
          channel: "STAGE_CHANGED",
          category: "stage_changed",
          title: "Candidate stage updated",
          message: `${name} moved to ${pipelineStageLabel(parsed.data.currentStage)}`,
          candidateId: id,
          extraMetadata: { stage: parsed.data.currentStage },
        })
      );
    }
    logCandidateAccess({
      candidateId: id,
      organisationId,
      found: true,
      method: "PATCH",
    });
    return NextResponse.json({ candidate });
  } catch (error) {
    const { id } = await context.params;
    logCandidateAccess({
      candidateId: id,
      organisationId: "unknown",
      found: false,
      method: "PATCH",
      error,
    });
    if (!(error instanceof AppError)) {
      console.error("[api/candidates/[id]] PATCH database error:", error);
    }
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const auth = await requireApiPermission("DELETE_CANDIDATES");
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const organisationId = auth.session.user.organisationId;

    await candidateRepository.delete(id, organisationId);
    logCandidateAccess({
      candidateId: id,
      organisationId,
      found: true,
      method: "DELETE",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const { id } = await context.params;
    logCandidateAccess({
      candidateId: id,
      organisationId: "unknown",
      found: false,
      method: "DELETE",
      error,
    });
    if (!(error instanceof AppError)) {
      console.error("[api/candidates/[id]] DELETE database error:", error);
    }
    return handleApiError(error);
  }
}

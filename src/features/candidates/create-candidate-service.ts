import { AppError } from "@/lib/api/errors";
import { applicationRepository } from "@/features/applications/repositories/application-repository";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import type { CandidateCreateInput } from "@/lib/validations";

type CvFile = { buffer: Buffer; name: string; type: string; size: number };

export type CreateCandidateWithOptionsResult = {
  candidate: Awaited<ReturnType<typeof candidateRepository.create>>;
  application: Awaited<ReturnType<typeof applicationRepository.create>> | null;
  warnings: string[];
  cvAnalysisCompleted: boolean;
};

function optionalStepErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export async function createCandidateWithOptions(
  organisationId: string,
  userId: string,
  data: CandidateCreateInput,
  file?: CvFile,
  parseWithAi = false
): Promise<CreateCandidateWithOptionsResult> {
  const { jobId, ...candidateData } = data;
  const normalizedJobId = jobId?.trim() ? jobId.trim() : undefined;
  const warnings: string[] = [];

  const candidate = await candidateRepository.create(
    organisationId,
    candidateData,
    userId
  );

  let enrichedCandidate = candidate;
  let cvAnalysisCompleted = false;

  if (file) {
    try {
      await candidateRepository.uploadCV(
        candidate.id,
        organisationId,
        file,
        parseWithAi
      );
      cvAnalysisCompleted = parseWithAi;
      try {
        enrichedCandidate = await candidateRepository.findById(
          candidate.id,
          organisationId
        );
      } catch {
        warnings.push(
          "CV uploaded but the profile could not be refreshed. The candidate was still created."
        );
      }
    } catch (error) {
      warnings.push(
        optionalStepErrorMessage(
          error,
          "CV upload failed. The candidate was still created."
        )
      );
    }
  }

  let application = null;
  if (normalizedJobId) {
    try {
      application = await applicationRepository.create(
        organisationId,
        {
          candidateId: enrichedCandidate.id,
          jobId: normalizedJobId,
          stage: "APPLIED",
          ...(candidateData.source ? { source: candidateData.source } : {}),
        },
        userId
      );
    } catch (error) {
      warnings.push(
        optionalStepErrorMessage(
          error,
          "Could not link the candidate to the selected job. The candidate was still created."
        )
      );
    }
  }

  return {
    candidate: enrichedCandidate,
    application,
    warnings,
    cvAnalysisCompleted,
  };
}

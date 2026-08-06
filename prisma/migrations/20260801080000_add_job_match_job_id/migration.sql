-- Run duplicate cleanup before applying the unique index:
--   npm run db:cleanup-job-match-duplicates -- --apply
--   (dry run first: npx tsx prisma/scripts/check-job-match-duplicates.ts)

-- AlterTableALTER TABLE "CandidateJobMatchAnalysis" ADD COLUMN "jobId" TEXT,
ADD COLUMN "applicationId" TEXT;

-- CreateIndex
CREATE INDEX "CandidateJobMatchAnalysis_organisationId_jobId_idx" ON "CandidateJobMatchAnalysis"("organisationId", "jobId");

-- CreateIndex
CREATE INDEX "CandidateJobMatchAnalysis_candidateId_jobId_idx" ON "CandidateJobMatchAnalysis"("candidateId", "jobId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateJobMatchAnalysis_organisationId_candidateId_jobId_key" ON "CandidateJobMatchAnalysis"("organisationId", "candidateId", "jobId");

-- AddForeignKey
ALTER TABLE "CandidateJobMatchAnalysis" ADD CONSTRAINT "CandidateJobMatchAnalysis_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateJobMatchAnalysis" ADD CONSTRAINT "CandidateJobMatchAnalysis_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;

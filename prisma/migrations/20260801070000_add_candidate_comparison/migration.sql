-- CreateTable
CREATE TABLE "CandidateComparison" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "candidateIdsKey" TEXT NOT NULL,
    "candidateIdsJson" JSONB NOT NULL,
    "comparisonJson" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateComparison_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CandidateComparison_organisationId_jobId_candidateIdsKey_key" ON "CandidateComparison"("organisationId", "jobId", "candidateIdsKey");

-- CreateIndex
CREATE INDEX "CandidateComparison_organisationId_jobId_idx" ON "CandidateComparison"("organisationId", "jobId");

-- AddForeignKey
ALTER TABLE "CandidateComparison" ADD CONSTRAINT "CandidateComparison_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateComparison" ADD CONSTRAINT "CandidateComparison_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateComparison" ADD CONSTRAINT "CandidateComparison_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

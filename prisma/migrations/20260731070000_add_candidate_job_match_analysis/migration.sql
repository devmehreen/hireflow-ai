-- CreateTable
CREATE TABLE "CandidateJobMatchAnalysis" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "jobDescription" TEXT NOT NULL,
    "matchScore" INTEGER NOT NULL,
    "recommendation" TEXT NOT NULL,
    "analysisJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateJobMatchAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CandidateJobMatchAnalysis_candidateId_createdAt_idx" ON "CandidateJobMatchAnalysis"("candidateId", "createdAt");

-- CreateIndex
CREATE INDEX "CandidateJobMatchAnalysis_organisationId_idx" ON "CandidateJobMatchAnalysis"("organisationId");

-- AddForeignKey
ALTER TABLE "CandidateJobMatchAnalysis" ADD CONSTRAINT "CandidateJobMatchAnalysis_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateJobMatchAnalysis" ADD CONSTRAINT "CandidateJobMatchAnalysis_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "CandidateProfileAnalysis" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "profileScore" INTEGER NOT NULL,
    "analysisJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateProfileAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CandidateProfileAnalysis_candidateId_key" ON "CandidateProfileAnalysis"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateProfileAnalysis_organisationId_idx" ON "CandidateProfileAnalysis"("organisationId");

-- AddForeignKey
ALTER TABLE "CandidateProfileAnalysis" ADD CONSTRAINT "CandidateProfileAnalysis_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateProfileAnalysis" ADD CONSTRAINT "CandidateProfileAnalysis_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

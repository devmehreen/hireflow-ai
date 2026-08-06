-- Idempotency key for interview creation (prevents duplicate rows from retries/double-submit).
ALTER TABLE "Interview" ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "Interview_idempotencyKey_key" ON "Interview"("idempotencyKey");

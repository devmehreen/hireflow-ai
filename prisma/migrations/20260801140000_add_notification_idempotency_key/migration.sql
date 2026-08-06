-- Add idempotencyKey to Notification for deduplicated interview (and other) events.
ALTER TABLE "Notification" ADD COLUMN "idempotencyKey" TEXT;

-- PostgreSQL treats NULL as distinct in unique constraints, so notifications without a key are unaffected.
CREATE UNIQUE INDEX "Notification_organisationId_userId_idempotencyKey_key"
  ON "Notification"("organisationId", "userId", "idempotencyKey");

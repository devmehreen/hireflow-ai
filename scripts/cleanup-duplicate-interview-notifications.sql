/**
 * One-time cleanup for duplicate interview notification rows created before idempotency keys.
 *
 * Run against a backup first. Keeps the earliest row per duplicate group.
 *
 * Usage:
 *   psql $DATABASE_URL -f scripts/cleanup-duplicate-interview-notifications.sql
 *
 * Or via Prisma:
 *   npx prisma db execute --file scripts/cleanup-duplicate-interview-notifications.sql
 */

-- 1. Backfill idempotency keys where missing (safe; skips rows that would conflict).
WITH candidates AS (
  SELECT
    n.id,
    CASE
      WHEN n.metadata->>'category' = 'interview_scheduled' THEN
        n."organisationId" || ':' || n."userId" || ':' || (n.metadata->>'interviewId') || ':INTERVIEW_ASSIGNED'
      WHEN n.metadata->>'category' = 'interview_cancelled' THEN
        n."organisationId" || ':' || n."userId" || ':' || (n.metadata->>'interviewId') || ':INTERVIEW_CANCELLED'
      WHEN n.metadata->>'category' = 'interview_rescheduled' THEN
        n."organisationId" || ':' || n."userId" || ':' || (n.metadata->>'interviewId')
          || ':INTERVIEW_RESCHEDULED:' || (
            EXTRACT(EPOCH FROM n."createdAt") * 1000
          )::bigint::text
      ELSE NULL
    END AS computed_key
  FROM "Notification" n
  WHERE n."idempotencyKey" IS NULL
    AND n.metadata->>'interviewId' IS NOT NULL
    AND n.metadata->>'category' IN (
      'interview_scheduled',
      'interview_rescheduled',
      'interview_cancelled'
    )
)
UPDATE "Notification" n
SET "idempotencyKey" = c.computed_key
FROM candidates c
WHERE n.id = c.id
  AND c.computed_key IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "Notification" existing
    WHERE existing."organisationId" = n."organisationId"
      AND existing."userId" = n."userId"
      AND existing."idempotencyKey" = c.computed_key
      AND existing.id <> n.id
  );

-- 2. Remove exact duplicate rows (same org, recipient, interview, category, message).
DELETE FROM "Notification" n
USING (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY
        "organisationId",
        "userId",
        metadata->>'interviewId',
        metadata->>'category',
        message
      ORDER BY "createdAt" ASC
    ) AS row_num
  FROM "Notification"
  WHERE metadata->>'interviewId' IS NOT NULL
    AND metadata->>'category' IN (
      'interview_scheduled',
      'interview_rescheduled',
      'interview_cancelled'
    )
) duplicates
WHERE n.id = duplicates.id
  AND duplicates.row_num > 1;

-- 3. Remove duplicates that share the same idempotency key (keep earliest).
DELETE FROM "Notification" n
USING (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY "organisationId", "userId", "idempotencyKey"
      ORDER BY "createdAt" ASC
    ) AS row_num
  FROM "Notification"
  WHERE "idempotencyKey" IS NOT NULL
) duplicates
WHERE n.id = duplicates.id
  AND duplicates.row_num > 1;

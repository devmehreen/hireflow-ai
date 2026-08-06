/**
 * One-time cleanup for accidental duplicate Interview rows created before idempotency keys.
 *
 * Only removes rows confirmed as accidental duplicates: same application, schedule,
 * type, status, assignee, duration, location, meeting URL, notes and title.
 * Keeps the earliest created row in each duplicate group.
 *
 * Run against a backup first.
 *
 * Usage:
 *   npx prisma db execute --schema prisma/schema.prisma --file scripts/cleanup-duplicate-interviews.sql
 */

WITH duplicate_groups AS (
  SELECT
    i."applicationId",
    i."scheduledAt",
    i.type,
    i.status,
    COALESCE(i."assigneeId", '') AS assignee_key,
    i.duration,
    COALESCE(i.location, '') AS location_key,
    COALESCE(i."meetingUrl", '') AS meeting_url_key,
    COALESCE(i.notes, '') AS notes_key,
    COALESCE(i.title, '') AS title_key,
    array_agg(i.id ORDER BY i."createdAt" ASC) AS interview_ids,
    COUNT(*)::int AS duplicate_count
  FROM "Interview" i
  WHERE i.status IN ('SCHEDULED', 'CONFIRMED')
  GROUP BY
    i."applicationId",
    i."scheduledAt",
    i.type,
    i.status,
    COALESCE(i."assigneeId", ''),
    i.duration,
    COALESCE(i.location, ''),
    COALESCE(i."meetingUrl", ''),
    COALESCE(i.notes, ''),
    COALESCE(i.title, '')
  HAVING COUNT(*) > 1
),
rows_to_remove AS (
  SELECT unnest(interview_ids[2:array_length(interview_ids, 1)]) AS interview_id
  FROM duplicate_groups
)
DELETE FROM "Notification" n
WHERE n.metadata->>'interviewId' IN (SELECT interview_id::text FROM rows_to_remove);

WITH duplicate_groups AS (
  SELECT
    i."applicationId",
    i."scheduledAt",
    i.type,
    i.status,
    COALESCE(i."assigneeId", '') AS assignee_key,
    i.duration,
    COALESCE(i.location, '') AS location_key,
    COALESCE(i."meetingUrl", '') AS meeting_url_key,
    COALESCE(i.notes, '') AS notes_key,
    COALESCE(i.title, '') AS title_key,
    array_agg(i.id ORDER BY i."createdAt" ASC) AS interview_ids,
    COUNT(*)::int AS duplicate_count
  FROM "Interview" i
  WHERE i.status IN ('SCHEDULED', 'CONFIRMED')
  GROUP BY
    i."applicationId",
    i."scheduledAt",
    i.type,
    i.status,
    COALESCE(i."assigneeId", ''),
    i.duration,
    COALESCE(i.location, ''),
    COALESCE(i."meetingUrl", ''),
    COALESCE(i.notes, ''),
    COALESCE(i.title, '')
  HAVING COUNT(*) > 1
),
rows_to_remove AS (
  SELECT unnest(interview_ids[2:array_length(interview_ids, 1)]) AS interview_id
  FROM duplicate_groups
)
DELETE FROM "Interview" i
USING rows_to_remove r
WHERE i.id = r.interview_id;

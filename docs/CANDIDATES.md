# Candidate Management

HireFlow AI stores candidates in **PostgreSQL via Prisma**, scoped to each **organisation** (multi-tenant ATS model). This project does **not** use Supabase; access control is enforced in API routes and repositories, equivalent to Row Level Security.

## Schema

The `Candidate` model (`prisma/schema.prisma`) includes:

| Field | Type | Notes |
|-------|------|-------|
| `id` | `cuid` | Primary key |
| `organisationId` | `uuid/cuid` | Tenant scope — all queries filter by this |
| `createdById` | optional user FK | Who added the candidate |
| `firstName`, `lastName` | text | Split from full name on create |
| `email`, `phone` | text | Email required on manual create |
| `city`, `country` | text | Parsed from optional location string |
| `currentJobTitle`, `appliedRole`, `company` | text | Role context |
| `employmentType`, `salaryExpectation` | text | Optional |
| `yearsOfExperience` | int | Optional |
| `currentStage` | `CandidateStage` enum | Applied → Hired/Rejected |
| `source` | text | LinkedIn, Indeed, Referral, etc. |
| `skills` | `String[]` | Tag-style skills |
| `summary`, `recruiterNotes` | text | Professional summary & internal notes |
| `createdAt`, `updatedAt` | timestamptz | Auto-managed |

**Indexes:** `organisationId`, `[organisationId, currentStage]`, `[organisationId, appliedRole]`, `[organisationId, createdAt]`, `email`.

### Stages

`APPLIED`, `SCREENING`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`

### Sources (validated in Zod)

LinkedIn, Indeed, Referral, Careers page, Recruitment agency, Other

## Security

- All candidate API routes require authentication via NextAuth.
- Permissions: `VIEW_CANDIDATES`, `MANAGE_CANDIDATES`.
- Every repository method accepts `organisationId` and filters `WHERE organisationId = ?`.
- CV files are served through `/api/files/[...path]` with session + org checks.
- Storage paths: `cvs/{organisationId}/{candidateId}/...` (local disk or S3).

Users in the same organisation share candidates; users in other organisations cannot access them.

## Apply schema changes

```bash
npm run db:push
npm run db:seed   # optional demo data
```

For production, prefer:

```bash
npm run db:migrate
```

## API routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/candidates` | List with `search`, `stage`, `role`, `source`, pagination |
| POST | `/api/candidates` | Create (JSON or multipart with CV) |
| GET | `/api/candidates/stats` | Dashboard stats |
| GET | `/api/candidates/[id]` | Detail |
| PATCH | `/api/candidates/[id]` | Update or stage-only change |
| DELETE | `/api/candidates/[id]` | Delete candidate + CV files |
| POST | `/api/candidates/[id]/cv` | Upload/replace CV |

## UI routes

| Path | Purpose |
|------|---------|
| `/candidates` | Search, filter, list |
| `/candidates/new` | Add candidate form |
| `/candidates/[id]` | Profile |
| `/candidates/[id]/edit` | Edit form |

Filters persist in the URL: `?search=&stage=&role=&source=`

## CV storage

- **Allowed types:** PDF, DOC, DOCX
- **Max size:** 10 MB
- **Local mode (default):** files under `./uploads`, served at `/api/files/...`
- **S3 mode:** set `STORAGE_MODE=s3` and AWS env vars (see `docs/DEPLOYMENT.md`)

Only the storage key/URL reference is stored on the `Document` record.

## TypeScript types

See `src/features/candidates/types.ts` for `CandidateWithMeta`, `CandidateInsert`, `CandidateUpdate`, `CandidateStage`, and `CandidateSource`.

Shared client helpers live in `src/features/candidates/client.ts` and `src/features/candidates/form-data.ts`.

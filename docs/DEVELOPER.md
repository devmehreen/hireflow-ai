# HireFlow AI — Developer Documentation

## Architecture Overview

HireFlow AI follows **Clean Architecture** principles with a **feature-based folder structure** and the **Repository Pattern** for data access.

```
┌─────────────────────────────────────────────────┐
│                   Presentation                   │
│         (Pages, Components, API Routes)        │
├─────────────────────────────────────────────────┤
│                   Application                    │
│         (Repositories, Services, Hooks)          │
├─────────────────────────────────────────────────┤
│                     Domain                       │
│         (Types, Validations, Permissions)        │
├─────────────────────────────────────────────────┤
│                  Infrastructure                  │
│    (Prisma, Redis, S3, Gemini API, NextAuth)    │
└─────────────────────────────────────────────────┘
```

---

## Key Design Patterns

### Repository Pattern

Each feature module has a repository class that encapsulates all database operations:

```typescript
// src/features/jobs/repositories/job-repository.ts
export class JobRepository {
  async findAll(organisationId: string, filters?: JobFilters) { ... }
  async findById(id: string, organisationId: string) { ... }
  async create(data: CreateJobInput) { ... }
  async update(id: string, data: UpdateJobInput) { ... }
  async archive(id: string) { ... }
  async duplicate(id: string) { ... }
}
```

API routes use repositories — they never call Prisma directly:

```typescript
// src/app/api/jobs/route.ts
const repo = new JobRepository();
const jobs = await repo.findAll(session.user.organisationId, filters);
```

### Permission Checks

Two helpers for auth:

- `requireAuth()` — Server components/pages (redirects to login)
- `requireApiAuth()` / `requireApiPermission()` — API routes (returns JSON 401/403)

```typescript
const session = await requireApiPermission("MANAGE_JOBS");
```

### Validation

All input is validated with Zod schemas in `src/lib/validations/`:

```typescript
const parsed = jobSchema.safeParse(body);
if (!parsed.success) {
  return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
}
```

---

## Database Schema

### Entity Relationship Overview

```
Organisation ──┬── User
               ├── Job ──── Application ──── Interview
               ├── Candidate ──┬── Document
               │               ├── Note
               │               └── CandidateRating
               ├── Notification
               ├── EmailTemplate
               ├── AuditLog
               └── ApiUsage
```

### Key Models

| Model | Purpose |
|-------|---------|
| Organisation | Multi-tenant root entity |
| User | Team members with RBAC roles |
| Job | Vacancy with skills, qualifications, salary |
| Candidate | Structured profile extracted from CVs |
| Application | Links candidate to job with pipeline stage |
| Interview | Scheduled interviews with AI questions |
| Document | Uploaded CVs with parsed data |

See `prisma/schema.prisma` for the complete schema.

---

## AI Integration

HireFlow’s flagship AI features — CV analysis, job-match scoring, the recruitment assistant, candidate comparison, interview question generation, and recruiter emails — are powered by the **Google Gemini API** via `src/lib/ai/gemini-shared.ts`.

Legacy paths (application scoring, natural-language search, and calendar interview questions) still use OpenAI GPT-4o-mini in `src/lib/ai/openai.ts`.

### Gemini-powered features

| Feature | Module |
|---------|--------|
| CV analysis | `src/lib/ai/analyse-cv.ts` |
| Job-match analysis | `src/lib/ai/analyse-job-match.ts` |
| Recruitment assistant | `src/lib/ai/generate-recruitment-assistant-response.ts` |
| Candidate comparison | `src/lib/ai/generate-candidate-comparison.ts` |
| Job-match interview questions | `src/lib/ai/generate-job-match-interview-questions.ts` |
| Recruiter emails | `src/lib/ai/generate-job-match-email.ts` |

Set `GEMINI_API_KEY` in `.env.local` for development. Optional `GEMINI_CV_MODEL` overrides the default model.

### Legacy OpenAI paths

#### Candidate Analysis

Located in `src/lib/ai/openai.ts`. The `analyzeCandidate()` function:

1. Builds a prompt from job requirements and candidate profile
2. Sends to OpenAI GPT-4o-mini with JSON response format
3. Returns structured analysis with scores and explanations
4. Tracks API usage for monitoring and cost analysis

The system prompt explicitly instructs the AI to adapt to any industry — never assuming software engineering roles.

### Natural Language Search

`naturalLanguageSearch()` sends candidate summaries and the user's query to OpenAI, which returns ranked results with relevance scores and reasons.

### Interview Questions

`generateInterviewQuestions()` creates role-specific questions across 5 categories, adapting technical questions only when relevant to the profession.

---

## CV Parsing

Located in `src/lib/documents/parser.ts`.

**Supported formats:** PDF (via pdf-parse), DOCX (via mammoth)

**Extracted fields:**
- Contact details (name, email, phone, LinkedIn)
- Skills, languages, certifications, licences
- Employment history, education, projects
- Summary/profile section

Parsing uses regex-based section extraction. For production, consider enhancing with AI-based extraction for higher accuracy on complex CV formats.

---

## File Storage

Located in `src/lib/storage/index.ts`.

**Development:** Local filesystem (`./uploads/`)
**Production:** AWS S3

Set `STORAGE_MODE=local` or `STORAGE_MODE=s3` in environment.

Files are validated for type (PDF/DOCX) and size (10MB max) before upload.

---

## Authentication Flow

1. **Register:** Creates Organisation + User (OWNER role) with hashed password
2. **Login:** NextAuth credentials provider validates password
3. **MFA:** If enabled, requires TOTP token after password validation
4. **Session:** JWT-based with 24-hour expiry
5. **Middleware:** Protects dashboard routes, redirects unauthenticated users

MFA uses TOTP (compatible with Google Authenticator, Authy, etc.) via `otplib`.

---

## Caching & Rate Limiting

Redis is used for:

- **Rate limiting:** `rateLimit(key, max, windowMs)` in `src/lib/redis.ts`
- **Caching:** `cacheGet/cacheSet/cacheDelete` helpers

Rate limits apply per-user on API routes.

---

## Adding a New Feature

1. **Schema:** Add models to `prisma/schema.prisma`, run `npm run db:push`
2. **Validation:** Add Zod schemas to `src/lib/validations/`
3. **Repository:** Create `src/features/[name]/repositories/[name]-repository.ts`
4. **API:** Create routes in `src/app/api/[name]/`
5. **UI:** Create pages in `src/app/[name]/` using `DashboardShell`
6. **Permissions:** Add to `PERMISSIONS` in `src/lib/auth/permissions.ts`
7. **Tests:** Add unit tests in `tests/unit/`
8. **Docs:** Update `docs/API.md` and `ROADMAP.md`

---

## Environment Setup

### Required

| Variable | Description |
|----------|-------------|
| DATABASE_URL | PostgreSQL connection string |
| NEXTAUTH_SECRET | Random secret for JWT signing |
| NEXTAUTH_URL | Application URL |

### Optional

| Variable | Description |
|----------|-------------|
| GEMINI_API_KEY | Required for CV analysis, job-match, assistant, comparisons, and recruiter emails |
| OPENAI_API_KEY | Optional — legacy application scoring, search, and calendar interview questions |
| REDIS_URL | Required for rate limiting/caching |
| AWS_* | Required for S3 storage in production |
| RESEND_API_KEY | Required for email sending |

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run db:push` | Push schema to database |
| `npm run db:seed` | Seed demo data |
| `npm run db:studio` | Open Prisma Studio |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run Playwright tests |
| `npm run typecheck` | TypeScript type checking |

---

## Code Style

- Strict TypeScript — no `any` unless absolutely necessary
- Feature-based folders — keep related code together
- Repository pattern — no direct Prisma calls in API routes
- Zod validation — validate all external input
- Permission checks — every mutating API route checks RBAC
- Error handling — use `AppError` and `handleApiError` consistently

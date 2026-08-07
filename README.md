# HireFlow AI

 Live Demo: https://hireflow-ai-coral.vercel.app

HireFlow AI is a full-stack applicant tracking system built as a portfolio project. It helps recruitment teams manage jobs, candidates, and applications in one workspace — from CV intake and AI-assisted screening through pipeline management, interview scheduling, team collaboration, and analytics.

The platform is designed for multi-industry hiring (healthcare, finance, retail, construction, education, hospitality, and more), not just software roles.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?style=flat-square&logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue?style=flat-square&logo=postgresql)

---

## Key features

Features verified against the current codebase. Items marked **partial** or **legacy** are implemented but incomplete, experimental, or not exposed in the main UI.

| Feature | Status |
|---------|--------|
| Candidate and talent-pool management | Fully implemented |
| CV upload and structured parsing | Fully implemented (rule-based extraction on upload; optional Gemini analysis on create form) |
| AI candidate-profile analysis (Gemini CV analysis) | Fully implemented |
| Job-specific candidate matching | Fully implemented |
| Side-by-side candidate comparison (job-scoped) | Fully implemented |
| AI Recruitment Assistant | Fully implemented |
| Talent-pool keyword search | Fully implemented (SQL filters on the candidates page) |
| Natural-language candidate search (OpenAI API) | Legacy — API route exists; **not wired to the current UI** |
| Recruiter email generation (job-match) | Fully implemented |
| Interview-question generation (job-match) | Fully implemented |
| Interview-question generation (calendar interviews) | Fully implemented (OpenAI legacy path) |
| Jobs and applications | Fully implemented |
| Hiring pipeline (Kanban) | Fully implemented |
| Interview scheduling, assignment, rescheduling and cancellation | Fully implemented |
| In-app notifications | Fully implemented (polling; not realtime push) |
| Team notes and @mentions | Fully implemented |
| Organisation workspaces | Fully implemented (single org per user; multi-org creation UI marked “coming soon”) |
| Invitations and team membership | Fully implemented |
| Role-based access control | Fully implemented (server-side enforcement on API routes) |
| Recruitment analytics | Partial — live funnel/dashboard data; some dashboard widgets use sample data when thresholds are not met |
| Hiring-report PDF export | Fully implemented (client-side export from job-match results) |
| Comparison PDF/CSV export | Fully implemented (client-side export from job compare view) |
| MFA at login | Partial — TOTP verification works; settings UI for enrolment is placeholder |
| Application AI scoring (OpenAI) | Legacy — API route exists; **not wired to the current UI** |
| Rate limiting via Redis | Present in code but **not wired** to API routes |
| Slack / Teams integrations | Not implemented (env placeholders only) |

---

## AI architecture

HireFlow uses **two AI providers**. Gemini powers the flagship recruitment features. OpenAI remains on a small number of legacy routes. The project is **not** fully Gemini-powered.

| AI feature | Provider | Implementation status |
|------------|----------|------------------------|
| CV analysis (Gemini form flow) | Google Gemini API | Active |
| Job-match analysis | Google Gemini API | Active |
| AI Recruitment Assistant | Google Gemini API | Active |
| Candidate comparison (job compare) | Google Gemini API | Active |
| Recruiter email generation | Google Gemini API | Active |
| Job-match interview questions | Google Gemini API | Active |
| Calendar interview questions | OpenAI GPT-4o-mini | Active (legacy) |
| Application scoring | OpenAI GPT-4o-mini | Legacy API only (no UI) |
| Natural-language candidate search | OpenAI GPT-4o-mini | Legacy API only (no UI) |
| Legacy candidate compare API | OpenAI GPT-4o-mini | Legacy API only (superseded by job compare) |
| CV text extraction on upload | Rule-based (`pdf-parse`, `mammoth`) | Active (non-AI) |

Primary implementation: `src/lib/ai/gemini-shared.ts` (`GEMINI_API_KEY`).  
Legacy implementation: `src/lib/ai/openai.ts` (`OPENAI_API_KEY`).

---

## Technology stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) |
| UI | React 19, TypeScript, Tailwind CSS, shadcn/ui (Radix primitives) |
| State & forms | TanStack React Query, React Hook Form, Zod |
| Charts | Recharts |
| Animation | Framer Motion |
| Backend | Next.js API routes, repository pattern |
| Database | PostgreSQL 16, Prisma ORM |
| Authentication | NextAuth.js (Auth.js), bcrypt, TOTP (otplib) |
| AI | Google Gemini API (`@google/genai`); OpenAI SDK for legacy paths |
| Documents | pdf-parse, mammoth |
| Export | jsPDF (client-side PDF) |
| Email | Resend |
| Storage | Local filesystem (dev) or AWS S3 |
| Testing | Jest, Testing Library, Playwright |
| Containerisation | Docker, Docker Compose |

Redis (`ioredis`) is included as infrastructure code but is **not currently used** by live API routes.

---

## Architecture and project structure

```
src/
├── app/                    # Pages and API routes (Next.js App Router)
│   ├── (auth)/             # Login, register, password reset
│   ├── api/                # REST API endpoints
│   ├── dashboard/          # Overview
│   ├── jobs/               # Job management and compare
│   ├── candidates/         # Talent pool and profiles
│   ├── assistant/          # AI Recruitment Assistant
│   ├── pipeline/           # Kanban hiring board
│   ├── calendar/           # Interview scheduling
│   ├── analytics/          # Recruitment analytics
│   ├── team/               # Members and invitations
│   ├── settings/           # User and organisation settings
│   └── admin/              # Audit logs (authorised roles)
├── components/             # Shared UI (layout, dashboard, candidates, etc.)
├── features/               # Feature modules and repositories
│   ├── jobs/
│   ├── candidates/
│   ├── applications/
│   ├── interviews/
│   ├── comparisons/
│   ├── assistant/
│   ├── notes/
│   ├── members/
│   └── analytics/
└── lib/                    # Auth, AI, documents, storage, validations, notifications

prisma/                     # Schema, migrations, seed, maintenance scripts
tests/                      # Unit tests (Jest) and E2E tests (Playwright)
docs/                       # Developer and deployment documentation
docker-compose.yml          # Local PostgreSQL, Redis, and app services
```

---

## Getting started

### Prerequisites

- Node.js 20+
- Docker Desktop (recommended for PostgreSQL)
- Google Gemini API key (required for flagship AI features)
- OpenAI API key (optional — only needed for calendar interview questions and legacy API routes)

### 1. Installation

```bat
git clone <repository-url>
cd HireFlowAI
npm.cmd install
```

`postinstall` runs `prisma generate` automatically.

### 2. Environment setup

```bat
copy .env.example .env
```

Add secrets to `.env` or `.env.local`. Next.js loads `.env.local` with higher priority.  
**Never commit `.env` or `.env.local`.**

Minimum for local development:

```env
DATABASE_URL="postgresql://hireflow:hireflow_secret@localhost:5432/hireflow_ai?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secure-random-string"
GEMINI_API_KEY="your-gemini-api-key"
```

Generate a secret (PowerShell example):

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

### 3. PostgreSQL with Docker

```bat
docker compose up -d postgres
```

Redis is included in Docker Compose but optional for current app behaviour.

### 4. Prisma client and schema

```bat
npm.cmd exec prisma generate
npm.cmd exec prisma db push
```

Use `db push` for local schema sync. Do **not** run `prisma migrate reset`, `db push --force-reset`, or delete production data.

### 5. Seed demo data (optional)

```bat
npm.cmd run db:seed
```

Only seed a fresh or intentionally empty database.

### 6. Start the development server

```bat
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 7. Demo login (after seeding)

| Field | Value |
|-------|-------|
| Email | `sarah.chen@meridianhealthcare.example.com` |
| Password | `Demo1234!` |

### 8. Verification commands

```bat
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

E2E tests (requires a running app):

```bat
npm.cmd run test:e2e
```

---

## Environment variables

Documented from `process.env` usage in `src/`. Placeholders only — never commit real values.

| Variable | Required | Purpose | Used by |
|----------|----------|---------|---------|
| `DATABASE_URL` | Yes | PostgreSQL connection string | Prisma, registration health checks |
| `NEXTAUTH_URL` | Yes | Canonical app URL for auth callbacks | NextAuth, email links |
| `NEXTAUTH_SECRET` | Yes | JWT/session signing secret | Middleware, NextAuth |
| `GEMINI_API_KEY` | Yes* | Google Gemini API access | CV analysis, job-match, assistant, comparison, emails, interview Qs |
| `GEMINI_CV_MODEL` | No | Override default Gemini model | `gemini-shared.ts` |
| `OPENAI_API_KEY` | No** | OpenAI API access | Legacy routes in `openai.ts` |
| `REDIS_URL` | No | Redis connection | `lib/redis.ts` (not wired to routes) |
| `STORAGE_MODE` | No | `local` or `s3` | File uploads |
| `LOCAL_STORAGE_PATH` | No | Local upload directory | Storage adapter |
| `AWS_ACCESS_KEY_ID` | No | S3 credentials | S3 storage |
| `AWS_SECRET_ACCESS_KEY` | No | S3 credentials | S3 storage |
| `AWS_REGION` | No | S3 region | S3 storage |
| `AWS_S3_BUCKET` | No | S3 bucket name | S3 storage |
| `RESEND_API_KEY` | No | Transactional email | Invitations, password reset |
| `EMAIL_FROM` | No | Sender address | Email service |
| `APP_URL` | No | Fallback base URL for links | Email service |
| `APP_TIMEZONE` / `TZ` | No | Default timezone for scheduling | Interview scheduling |
| `APP_NAME` | No | Documented only | Not referenced in application code |
| `SLACK_WEBHOOK_URL` | No | Documented only | Not implemented |
| `TEAMS_WEBHOOK_URL` | No | Documented only | Not implemented |
| `RATE_LIMIT_MAX` | No | Documented only | Not wired |
| `RATE_LIMIT_WINDOW_MS` | No | Documented only | Not wired |

\*Required for all Gemini-powered features. The app runs without it but AI features will fail gracefully with configuration errors.  
\*\*Required only if you use calendar interview question generation or call legacy OpenAI API routes.

See [.env.example](.env.example) for placeholders.

---

## Roles and permissions

Six roles are defined in `src/lib/auth/roles.ts` and enforced server-side via `requireApiPermission()` on API routes and `PermissionGate` in the UI.

| Role | Summary |
|------|---------|
| **Owner** | Full organisation access including billing, audit logs, user invites, and deletion |
| **HR Admin** | Manage users, jobs, candidates, offers, settings, and audit logs |
| **Recruiter** | Create jobs, manage candidates, move pipeline stages, schedule and manage interviews |
| **Hiring Manager** | View jobs/candidates/analytics; move pipeline stages; schedule and manage interviews |
| **Interviewer** | View jobs/candidates/interviews; edit assigned interviews; submit feedback |
| **Viewer** | Read-only access to jobs, candidates, interviews, pipeline, and analytics |

Capabilities such as `SEND_OFFERS`, `MANAGE_BILLING`, and `DELETE_ORGANISATION` exist in the permission model but may not have dedicated UI flows yet.

Role hierarchy and invite rules: only **Owner** and **HR Admin** can invite new members.

---

## Testing

| Command | Description |
|---------|-------------|
| `npm.cmd test` | Jest unit tests (`tests/unit/`) |
| `npm.cmd run test:watch` | Jest watch mode |
| `npm.cmd run test:e2e` | Playwright E2E (`tests/e2e/`) |
| `npm.cmd run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm.cmd run lint` | ESLint via Next.js |

---

## Known limitations

- **Duplicate interview creation** — idempotency keys and submit guards exist, but duplicate rows have been observed in production-like testing; prevention is not fully proven end-to-end.
- **Legacy OpenAI paths** — application scoring, orphaned NL search API, and calendar interview questions still depend on OpenAI.
- **Talent-pool search** — the UI uses keyword/SQL search; OpenAI natural-language search is API-only.
- **Missing CV re-upload route** — `src/features/candidates/client.ts` references `POST /api/candidates/[id]/cv`, which is not implemented.
- **Invitation email delivery** — without `RESEND_API_KEY`, invitation links may only appear in server logs during development.
- **MFA enrolment** — login verification works; settings-page MFA setup is placeholder UI.
- **Multi-organisation creation** — sidebar shows “Add organisation (coming soon)”.
- **Analytics widgets** — some dashboard widgets fall back to sample data when live thresholds are not met.
- **Redis rate limiting** — client and env vars exist but middleware is not connected.
- **Team-note mention notifications** — implemented; historical notes may lack notifications if created before the fix.
- **AI output** — all AI-generated content requires human review before hiring decisions.

---

## Security and privacy notes

- Data is scoped by `organisationId` on API routes and repositories.
- Permission checks run server-side; do not rely on hidden UI alone.
- Candidate CVs and personal data are stored in PostgreSQL and local/S3 file storage.
- Store API keys only in `.env` / `.env.local`; never commit them.
- Invitation tokens and password-reset tokens must be treated as secrets.
- AI outputs are advisory only and must not be used as sole hiring criteria.

---

## Screenshots 
# Landing Page
<img width="1919" height="945" alt="image" src="https://github.com/user-attachments/assets/524ed58b-9887-4a3f-90a2-10afab018845" />

# Dashboard
<img width="1906" height="943" alt="Screenshot 2026-08-07 025735" src="https://github.com/user-attachments/assets/57697446-e008-43a6-91bf-89bfb11d78b9" />

# Candidate Profile 
<img width="1908" height="930" alt="image" src="https://github.com/user-attachments/assets/169a9b3f-a0db-46e6-86d9-7865540e23f3" />

# AI Job Match
<img width="1899" height="932" alt="image" src="https://github.com/user-attachments/assets/1107c727-4d4a-4c6e-8d98-af9765d93aa3" />

# Analytics
<img width="1906" height="882" alt="image" src="https://github.com/user-attachments/assets/70e6dccc-228a-4f0c-90ba-45d30c8fda7d" />


For API details see [docs/API.md](docs/API.md). For deployment see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Licence

Proprietary. All rights reserved.

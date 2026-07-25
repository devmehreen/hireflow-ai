# HireFlow AI

**Enterprise Applicant Tracking System powered by Artificial Intelligence**

HireFlow AI is a production-grade ATS designed for organisations of every size and industry. Recruit for healthcare, retail, finance, construction, engineering, hospitality, education, government, and any other profession — with AI that adapts dynamically to each role.

![HireFlow AI](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?style=flat-square&logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue?style=flat-square&logo=postgresql)
![License](https://img.shields.io/badge/License-Proprietary-red?style=flat-square)

---

## Features

- **AI Candidate Analysis** — Automatic CV parsing, suitability scoring, and natural language explanations
- **Natural Language Search** — *"Find registered nurses with ICU experience"* works across every profession
- **Hiring Pipeline** — Drag-and-drop Kanban board with 9 configurable stages
- **Interview Assistant** — AI-generated questions adapted to job, candidate, and industry
- **Recruitment Analytics** — Funnel charts, time-to-hire, score distribution, and more
- **Team Collaboration** — Notes, @mentions, ratings, and interviewer assignment
- **Multi-Industry Support** — Jobs and AI analysis adapt to any profession, not just tech
- **Enterprise Security** — RBAC, MFA, audit logs, rate limiting, CSRF/XSS protection
- **Dark Mode** — Premium UI with a human-centred design system inspired by Ashby, Greenhouse, and Linear

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, TailwindCSS, shadcn/ui |
| State | React Query, React Hook Form, Zod |
| Charts | Recharts |
| Animation | Framer Motion |
| Backend | Next.js API Routes, Prisma ORM |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Auth | NextAuth/Auth.js, JWT, MFA (TOTP) |
| AI | OpenAI GPT-4o-mini |
| Storage | AWS S3 / Local filesystem |
| Testing | Jest, Playwright |
| Deployment | Docker, Docker Compose |

---

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose (recommended)
- OpenAI API key (for AI features)

### 1. Clone and install

```bash
git clone <repository-url>
cd HireFlowAI
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values. Minimum required:

```env
DATABASE_URL="postgresql://hireflow:hireflow_secret@localhost:5432/hireflow_ai?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secure-random-string"
OPENAI_API_KEY="sk-your-key"
REDIS_URL="redis://localhost:6379"
```

### 3. Start infrastructure

```bash
docker compose up -d postgres redis
```

### 4. Set up database

```bash
npm run db:push
npm run db:seed
```

### 5. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Demo Login

| Field | Value |
|-------|-------|
| Email | `sarah.chen@meridianhealthcare.example.com` |
| Password | `Demo1234!` |

---

## Docker (Full Stack)

Run everything with Docker Compose:

```bash
docker compose up -d
```

This starts PostgreSQL, Redis, and the application on port 3000.

---

## Project Structure

```
HireFlowAI/
├── prisma/
│   ├── schema.prisma      # Database schema
│   └── seed.ts            # Demo data seeder
├── src/
│   ├── app/               # Next.js App Router pages & API routes
│   │   ├── (auth)/        # Authentication pages
│   │   ├── api/           # REST API endpoints
│   │   ├── dashboard/     # Dashboard
│   │   ├── jobs/          # Job management
│   │   ├── candidates/    # Candidate management
│   │   ├── pipeline/      # Kanban board
│   │   ├── calendar/      # Interview scheduling
│   │   ├── analytics/     # Recruitment analytics
│   │   ├── settings/      # User & org settings
│   │   └── admin/         # Admin portal
│   ├── components/        # Shared UI components
│   │   ├── ui/            # shadcn/ui primitives
│   │   ├── layout/        # Shell, sidebar, header
│   │   ├── dashboard/     # Dashboard widgets
│   │   └── shared/        # Empty states, skeletons
│   ├── features/          # Feature modules (repository pattern)
│   │   ├── jobs/
│   │   ├── candidates/
│   │   ├── applications/
│   │   ├── interviews/
│   │   └── analytics/
│   └── lib/               # Core utilities
│       ├── auth/          # Authentication & RBAC
│       ├── ai/            # OpenAI integration
│       ├── documents/     # CV parsing
│       ├── storage/       # File upload (S3/local)
│       └── validations/   # Zod schemas
├── tests/                 # Unit & E2E tests
├── docs/                  # Documentation
├── docker-compose.yml
├── Dockerfile
└── ROADMAP.md             # Feature roadmap
```

---

## User Roles

| Role | Permissions |
|------|------------|
| **Owner** | Full access including organisation administration |
| **HR Admin** | Manage users, jobs, candidates, settings |
| **Recruiter** | Create jobs, manage candidates, schedule interviews |
| **Hiring Manager** | View candidates, manage pipeline, schedule interviews |
| **Interviewer** | View assigned candidates and interviews |

---

## API Overview

All API routes require authentication via NextAuth session cookie.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | List jobs |
| POST | `/api/jobs` | Create job |
| GET | `/api/jobs/[id]` | Get job detail |
| PATCH | `/api/jobs/[id]` | Update job |
| POST | `/api/jobs/[id]/duplicate` | Duplicate job |
| GET | `/api/candidates` | List candidates |
| POST | `/api/candidates` | Create candidate (with CV upload) |
| POST | `/api/candidates/search` | Natural language search |
| POST | `/api/candidates/compare` | Compare candidates |
| GET | `/api/applications` | List applications |
| PATCH | `/api/applications/[id]/stage` | Move pipeline stage |
| POST | `/api/applications/[id]/analyze` | Trigger AI analysis |
| GET/POST | `/api/interviews` | List/schedule interviews |
| POST | `/api/interviews/[id]/questions` | Generate AI questions |
| GET | `/api/analytics/dashboard` | Dashboard metrics |
| GET | `/api/analytics/funnel` | Funnel data |
| GET/PATCH | `/api/notifications` | Notifications |
| GET/POST | `/api/notes` | Candidate notes |

See [docs/API.md](docs/API.md) for full API documentation.

---

## Testing

```bash
# Unit tests
npm test

# E2E tests (requires running app)
npm run test:e2e

# Type checking
npm run typecheck
```

---

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production deployment guide.

Quick production build:

```bash
npm run build
npm start
```

---

## Environment Variables

See [.env.example](.env.example) for all available configuration options.

---

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the complete feature roadmap and completion status.

---

## License

Proprietary. All rights reserved.

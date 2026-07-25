# Database Schema — HireFlow AI

## Entity Relationship Diagram

```mermaid
erDiagram
    Organisation ||--o{ User : has
    Organisation ||--o{ Job : owns
    Organisation ||--o{ Candidate : stores
    Organisation ||--o{ Application : tracks
    Organisation ||--o{ Notification : sends
    Organisation ||--o{ AuditLog : logs
    Organisation ||--o{ ApiUsage : monitors
    Organisation ||--o{ EmailTemplate : configures

    User ||--o{ Job : creates
    User ||--o{ Note : writes
    User ||--o{ CandidateRating : gives
    User ||--o{ Interview : assigned
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : performs

    Job ||--o{ Application : receives
    Candidate ||--o{ Application : submits
    Candidate ||--o{ Document : uploads
    Candidate ||--o{ Note : has
    Candidate ||--o{ CandidateRating : rated

    Application ||--o{ Interview : schedules
    Application ||--o{ StageHistory : records
```

## Models

### Organisation
Multi-tenant root entity. Each company gets one organisation with subscription plan and settings.

| Field | Type | Description |
|-------|------|-------------|
| id | String (cuid) | Primary key |
| name | String | Company name |
| slug | String (unique) | URL-safe identifier |
| subscriptionPlan | Enum | FREE, STARTER, PROFESSIONAL, ENTERPRISE |
| stripeCustomerId | String? | Stripe customer reference |

### User
Team member with role-based permissions.

| Field | Type | Description |
|-------|------|-------------|
| role | Enum | OWNER, HR_ADMIN, RECRUITER, HIRING_MANAGER, INTERVIEWER |
| mfaEnabled | Boolean | MFA status |
| mfaSecret | String? | TOTP secret |

### Job
Vacancy with full requirements specification.

| Field | Type | Description |
|-------|------|-------------|
| status | Enum | DRAFT, OPEN, PAUSED, CLOSED, ARCHIVED |
| workArrangement | Enum | REMOTE, HYBRID, ON_SITE |
| requiredSkills | String[] | Mandatory skills |
| salaryMin/Max | Int? | Salary range |

### Candidate
Structured profile extracted from CVs.

| Field | Type | Description |
|-------|------|-------------|
| skills | String[] | Extracted skills |
| employmentHistory | JSON | Work experience array |
| education | JSON | Education array |
| certifications | String[] | Professional certifications |
| licences | String[] | Professional licences |

### Application
Links a candidate to a job with pipeline tracking.

| Field | Type | Description |
|-------|------|-------------|
| stage | Enum | Pipeline stage (9 stages) |
| aiScore | Float? | AI suitability score (0-100) |
| aiAnalysis | JSON? | Full AI analysis result |

### Interview
Scheduled interview with optional AI-generated questions.

| Field | Type | Description |
|-------|------|-------------|
| type | Enum | PHONE, VIDEO, IN_PERSON, PANEL, TECHNICAL, BEHAVIOURAL |
| aiQuestions | JSON? | Generated interview questions |
| feedback | JSON? | Post-interview feedback |

## Pipeline Stages

```
APPLIED → SCREENING → SHORTLISTED → INTERVIEW → ASSESSMENT → FINAL_INTERVIEW → OFFER → HIRED
                                                                                      ↓
                                                                                  REJECTED
```

## Indexes

Key indexes for query performance:
- `Organisation.slug` — tenant lookup
- `User.email` — authentication
- `User.organisationId` — tenant scoping
- `Job(organisationId, status)` — job listing
- `Application(organisationId, stage)` — pipeline queries
- `Application.aiScore` — score-based sorting
- `Candidate(organisationId)` — candidate listing
- `AuditLog(organisationId, createdAt)` — audit queries

## Migrations

Development: `npm run db:push`
Production: `npx prisma migrate deploy`

See `prisma/schema.prisma` for the complete schema definition.

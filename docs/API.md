# HireFlow AI — API Documentation

Base URL: `http://localhost:3000/api` (development)

All endpoints require authentication unless noted. Authentication is handled via NextAuth session cookies.

---

## Authentication

### POST `/auth/register`

Create a new organisation and owner account.

**Request Body:**
```json
{
  "firstName": "Sarah",
  "lastName": "Chen",
  "email": "sarah@company.com",
  "password": "SecurePass123",
  "confirmPassword": "SecurePass123",
  "organisationName": "Acme Corp"
}
```

**Response:** `201 Created`
```json
{
  "message": "Account created successfully",
  "organisationId": "clx..."
}
```

### POST `/auth/forgot-password`

**Request Body:**
```json
{ "email": "sarah@company.com" }
```

### POST `/auth/forgot-password`

**Request Body:**
```json
{
  "token": "reset-token-from-email",
  "password": "NewPass123",
  "confirmPassword": "NewPass123"
}
```

---

## Jobs

### GET `/jobs`

List jobs for the current organisation.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| status | string | Filter by status (OPEN, DRAFT, CLOSED, ARCHIVED) |
| search | string | Search title/description |
| page | number | Page number (default: 1) |
| limit | number | Items per page (default: 20) |

**Response:**
```json
{
  "jobs": [...],
  "total": 15,
  "page": 1,
  "limit": 20
}
```

### POST `/jobs`

Create a new job. Requires `MANAGE_JOBS` permission.

**Request Body:**
```json
{
  "title": "Registered Nurse - ICU",
  "description": "Full job description...",
  "department": "Critical Care",
  "industry": "Healthcare",
  "employmentType": "FULL_TIME",
  "workArrangement": "ON_SITE",
  "location": "Manchester",
  "salaryMin": 32000,
  "salaryMax": 42000,
  "requiredSkills": ["Patient Assessment", "IV Therapy"],
  "requiredQualifications": ["NMC Registration"],
  "experienceMin": 2
}
```

### GET `/jobs/[id]`

Get job detail with application count.

### PATCH `/jobs/[id]`

Update job fields. Set `"status": "ARCHIVED"` to archive.

### DELETE `/jobs/[id]`

Delete a job (only if no active applications).

### POST `/jobs/[id]/duplicate`

Duplicate a job with "(Copy)" appended to title.

---

## Candidates

### GET `/candidates`

List candidates.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| search | string | Text search on name/email/skills |
| page | number | Page number |
| limit | number | Items per page |

### POST `/candidates`

Create candidate. Accepts JSON or `multipart/form-data`.

**Multipart fields:**
- `file` — CV file (PDF/DOCX)
- `firstName`, `lastName`, `email`, etc.
- `jobId` — Optional: auto-create application

When a file is uploaded, the CV is parsed automatically and structured data is extracted.

### GET `/candidates/[id]`

Get candidate profile with applications, documents, notes, and ratings.

### PATCH `/candidates/[id]`

Update candidate profile fields.

### DELETE `/candidates/[id]`

Delete candidate and all associated data.

### POST `/candidates/search`

Natural language search powered by AI.

**Request Body:**
```json
{
  "query": "Find experienced warehouse workers with forklift licenses",
  "jobId": "optional-job-id"
}
```

**Response:**
```json
{
  "results": [
    {
      "id": "clx...",
      "firstName": "Michael",
      "lastName": "O'Brien",
      "relevanceScore": 92,
      "reason": "8 years warehouse management with forklift license"
    }
  ]
}
```

### POST `/candidates/compare`

Compare two or more candidates.

**Request Body:**
```json
{
  "candidateIds": ["id1", "id2"],
  "jobId": "optional-job-id"
}
```

---

## Applications

### GET `/applications`

List applications with candidate and job details.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| jobId | string | Filter by job |
| stage | string | Filter by pipeline stage |
| status | string | Filter by status |

### PATCH `/applications/[id]/stage`

Move application to a new pipeline stage. Requires `MANAGE_PIPELINE`.

**Request Body:**
```json
{
  "stage": "INTERVIEW",
  "note": "Strong candidate, scheduling panel interview"
}
```

Valid stages: `APPLIED`, `SCREENING`, `SHORTLISTED`, `INTERVIEW`, `ASSESSMENT`, `FINAL_INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`

### POST `/applications/[id]/analyze`

Trigger AI analysis for an application. Requires `MANAGE_CANDIDATES`.

**Response:**
```json
{
  "suitabilityScore": 92,
  "summary": "Strong ICU nurse with all required certifications...",
  "strengths": ["NMC registered", "6 years ICU experience"],
  "weaknesses": ["No ECMO experience"],
  "recommendation": "Recommend proceeding to interview"
}
```

---

## Interviews

### GET `/interviews`

List interviews. Filter by date range, status, assignee.

### POST `/interviews`

Schedule an interview. Requires `SCHEDULE_INTERVIEWS`.

**Request Body:**
```json
{
  "applicationId": "clx...",
  "title": "Panel Interview",
  "type": "PANEL",
  "scheduledAt": "2026-08-01T10:00:00Z",
  "duration": 60,
  "location": "Room 4B",
  "assigneeId": "user-id"
}
```

### POST `/interviews/[id]/questions`

Generate AI interview questions.

**Response:**
```json
{
  "behavioural": ["Tell me about a time you..."],
  "situational": ["How would you handle..."],
  "technical": ["Explain your approach to..."],
  "competency": ["Describe your experience with..."],
  "followUp": ["Can you elaborate on..."]
}
```

---

## Analytics

### GET `/analytics/dashboard`

Dashboard metrics for the current organisation.

**Response:**
```json
{
  "openJobs": 5,
  "totalCandidates": 48,
  "activeApplications": 32,
  "hiredThisMonth": 3,
  "upcomingInterviews": 4,
  "averageAiScore": 76.5,
  "recentApplications": 12,
  "applicationsByStage": [...],
  "offersSent": 2
}
```

### GET `/analytics/funnel`

Recruitment funnel data.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| jobId | string | Filter by job |
| from | string | Start date (ISO) |
| to | string | End date (ISO) |

---

## Notifications

### GET `/notifications`

List notifications for current user.

### PATCH `/notifications`

Mark notifications as read.

**Request Body:**
```json
{
  "ids": ["notification-id-1", "notification-id-2"]
}
```

---

## Notes

### GET `/notes?candidateId=xxx`

Get notes for a candidate.

### POST `/notes`

Add a note to a candidate.

**Request Body:**
```json
{
  "candidateId": "clx...",
  "content": "Excellent background. @user-id please review.",
  "mentions": ["user-id"],
  "isPrivate": false
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

| Status | Description |
|--------|-------------|
| 400 | Validation error |
| 401 | Not authenticated |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

---

## Rate Limiting

API endpoints are rate-limited via Redis:
- Default: 100 requests per minute per user
- Configurable via `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MS`

---

## Permissions

See README for role-based permission matrix. API endpoints check permissions and return `403 Forbidden` when insufficient.

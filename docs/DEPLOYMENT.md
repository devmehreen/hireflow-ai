# HireFlow AI — Deployment Guide

## Production Checklist

- [ ] Set strong `NEXTAUTH_SECRET` (32+ random characters)
- [ ] Configure production PostgreSQL (managed service recommended)
- [ ] Configure Redis (ElastiCache, Upstash, or similar)
- [ ] Set up AWS S3 bucket with `STORAGE_MODE=s3`
- [ ] Configure Google Gemini API key with usage limits
- [ ] Configure OpenAI API key (optional — legacy AI paths)
- [ ] Configure Resend for transactional email
- [ ] Enable HTTPS (via reverse proxy or platform)
- [ ] Set `NODE_ENV=production`
- [ ] Run database migrations
- [ ] Configure monitoring and logging

---

## Docker Deployment

### Build and run

```bash
# Set environment variables
export NEXTAUTH_SECRET="your-production-secret"
export GEMINI_API_KEY="your-gemini-api-key"
export OPENAI_API_KEY="sk-..."  # Optional — legacy paths only

# Build and start all services
docker compose up -d --build
```

### Run migrations inside container

```bash
docker compose exec app npx prisma db push
docker compose exec app npx tsx prisma/seed.ts  # Optional: demo data
```

---

## Vercel Deployment

HireFlow AI can be deployed to Vercel with external PostgreSQL and Redis.

### 1. Connect repository to Vercel

### 2. Configure environment variables

Set all variables from `.env.example` in the Vercel dashboard.

### 3. Configure build

Build command: `npx prisma generate && npm run build`

Install command: `npm install`

### 4. External services

- **Database:** Use Vercel Postgres, Neon, Supabase, or RDS
- **Redis:** Use Upstash Redis
- **Storage:** AWS S3 (required — local storage won't work on Vercel)

---

## AWS Deployment

### Recommended architecture

```
Route 53 → CloudFront → ALB → ECS (Fargate)
                              ├── App Container (Next.js)
                              ├── RDS PostgreSQL
                              ├── ElastiCache Redis
                              └── S3 (documents)
```

### ECS Task Definition

- CPU: 512 (minimum), 1024 (recommended)
- Memory: 1024 MB (minimum), 2048 MB (recommended)
- Port: 3000
- Health check: `GET /api/health`

---

## Database Migrations

For production, use Prisma Migrate instead of `db push`:

```bash
# Create migration
npx prisma migrate dev --name init

# Deploy to production
npx prisma migrate deploy
```

---

## Monitoring

### Recommended tools

- **Application:** Sentry for error tracking
- **Infrastructure:** Datadog or CloudWatch
- **Uptime:** Better Uptime or Pingdom
- **Logs:** CloudWatch Logs or Papertrail

### Health check endpoint

Add a health check at `/api/health` that verifies:
- Database connectivity
- Redis connectivity
- Application readiness

---

## Security Hardening

1. **Database:** Use SSL connections, restrict network access
2. **Redis:** Enable AUTH, use TLS
3. **S3:** Block public access, use presigned URLs
4. **Secrets:** Use AWS Secrets Manager or similar — never commit to git
5. **CORS:** Restrict to your domain
6. **Rate limiting:** Tune `RATE_LIMIT_MAX` for production traffic
7. **Backups:** Enable automated PostgreSQL backups (daily minimum)

---

## Scaling Considerations

| Component | Scaling Strategy |
|-----------|-----------------|
| App | Horizontal (multiple containers/instances) |
| PostgreSQL | Read replicas for analytics queries |
| Redis | Redis Cluster for high availability |
| S3 | Auto-scales |
| Gemini API | Primary AI — rate limits per org via `ApiUsage` tracking |
| OpenAI | Legacy paths — rate limits per org via `ApiUsage` tracking |

---

## Backup & Recovery

### Database

```bash
# Backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Restore
psql $DATABASE_URL < backup_20260725.sql
```

### Files (S3)

Enable S3 versioning and cross-region replication for disaster recovery.

---

## CI/CD Pipeline

Recommended GitHub Actions workflow:

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t hireflow-ai .
      - run: docker push $REGISTRY/hireflow-ai:latest
      - run: # Deploy to ECS/Kubernetes
```

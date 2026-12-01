# Deployment — Egypt Nilevia

Status: **Phase 0 plan.** Hosting provider, domain and email provider await owner input (Q9). Nothing is deployed yet.

## 1. Environments
| Environment | Purpose | Data | Payments |
|---|---|---|---|
| Local | Development | Seed data, Docker Compose (Postgres, MinIO, Mailpit) | PayPal sandbox |
| Preview (per PR, optional) | Review UI changes | Seed data, isolated database branch | Sandbox |
| Staging | Pre-release QA, owner acceptance | Anonymised or seed data, never real customer data | Sandbox |
| Production | Live | Real data | PayPal live |

## 2. Target topology (D-020, pending Q9)
- **Container image** built by GitHub Actions, pushed to a registry, run as two services:
  - `web` — `node server.js` (Next.js standalone output), ≥ 2 instances behind the platform load balancer, health check `/api/health/ready`.
  - `worker` — `node worker.js`, 1 instance (pg-boss handles locking; can scale to 2).
- **PostgreSQL 16+** managed, EU (Frankfurt) region, PITR enabled, connection pooling (PgBouncer or provider pooler).
- **Object storage:** Cloudflare R2 — `nilevia-public` (media via CDN custom domain, e.g. `media.<domain>`), `nilevia-private` (payment proofs, exports; signed URLs only).
- **Cloudflare** in front: DNS, TLS, CDN, WAF managed rules, bot protection, rate limiting rules for auth/forms as a second layer.
- **Email:** transactional SMTP provider with SPF, DKIM and DMARC on the sending domain.
- **Monitoring:** error tracking (Sentry-compatible), uptime monitor, log drain.
- Candidate platforms that fit this shape: Render, Railway, Fly.io, DigitalOcean App Platform, or AWS (ECS Fargate + RDS) for larger scale. Final choice by cost and region with the owner.

## 3. Release process
1. PR → CI (typecheck, lint, unit, integration, i18n completeness, build, E2E) must pass; review required.
2. Merge to `main` → image build → deploy to **staging** automatically → smoke tests.
3. Promote the same image to **production** (manual approval).
4. Database migrations: `prisma migrate deploy` runs as a one-off release step **before** new `web` instances start. Migrations must be backwards-compatible with the previous release (expand → migrate → contract) so rollback of the app does not require rolling back the database.
5. Post-deploy: health checks, error-rate watch for 30 minutes, cache revalidation of changed content.

## 4. Rollback
Redeploy the previous image tag. Data-changing migrations are never rolled back automatically; a forward fix is preferred. Restore from PITR only for data corruption, following the runbook.

## 5. Configuration
All configuration through environment variables (see `.env.example`); secrets stored in the platform's secret manager, never in the repository. Production startup fails fast if a required variable is missing (validated with Zod at boot).

## 6. Backups and restore
- PITR ≥ 7 days on PostgreSQL; daily logical dump to a separate, versioned bucket (30 days).
- R2 object versioning / lifecycle for media; payment proofs retained per accounting rules.
- Quarterly restore drill into staging, recorded in this file (date, duration, result).

| Date | Drill | Result |
|---|---|---|
| — | — | Not yet performed |

## 7. Go-live checklist (Phase 11)
Domain + TLS, HSTS, DNS email records, PayPal live credentials + webhook registered, SMTP verified, legal pages reviewed and published, cookie consent live, sitemap submitted, robots allows production only (staging is `noindex` + basic auth), backups verified, monitoring alerts routed, Super Administrator accounts with 2FA, maintenance-mode tested, load test passed.

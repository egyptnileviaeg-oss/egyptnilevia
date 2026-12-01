# Deployment — Egypt Nilevia

Status: **Phase 2.** Owner confirmed (Q9): domain **egyptnilevia.com**, hosting **Hostinger Cloud** with MySQL (D-027). Nothing is deployed yet; the go-live steps run in Phase 11.

## 1. Environments
| Environment | Purpose | Data | Payments |
|---|---|---|---|
| Local | Development | Seed data, Docker Compose (MariaDB, Mailpit) | PayPal sandbox |
| Preview (per PR, optional) | Review UI changes | Seed data, isolated database branch | Sandbox |
| Staging | Pre-release QA, owner acceptance | Anonymised or seed data, never real customer data | Sandbox |
| Production | Live | Real data | PayPal live |

## 2. Hostinger Cloud topology (D-027, D-029)
- **Node.js web app** on Hostinger Cloud: build with `npm ci && npm run build`, start with `npm start`. The build needs no secrets or database.
- **MySQL** on the same Hostinger account (MySQL ≥ 8.0.16 or MariaDB ≥ 10.6, utf8mb4). `DATABASE_URL=mysql://user:password@host:3306/db`; keep `DATABASE_CONNECTION_LIMIT` low (5) on shared plans. Migrations: `npm run db:deploy` as a release step, then `npm run db:seed` once.
- **Cron** (hPanel → Advanced → Cron Jobs), every 5 minutes: `curl -fsS -X POST -H "Authorization: Bearer <CRON_SECRET>" https://egyptnilevia.com/api/cron/email` and the same for `/api/cron/bookings`; once a day (for example 03:00 Cairo): `/api/cron/departures`.
- **Email:** Hostinger mailbox SMTP (or another SMTP provider) for `no-reply@egyptnilevia.com`, with SPF, DKIM and DMARC records.
- **Environment variables:** as listed in `.env.example`; `APP_URL=https://egyptnilevia.com`, a fresh `BETTER_AUTH_SECRET` and `CRON_SECRET`, `CLIENT_IP_HEADER` set to the header Hostinger's proxy (or Cloudflare: `cf-connecting-ip`) uses for the visitor IP.
- **Media storage** (D-045): Hostinger disk. Set `MEDIA_ROOT` to an absolute folder outside the app directory (for example `/home/<user>/media`) so deploys keep it, and include it in backups. Optional `MEDIA_PUBLIC_BASE_URL` for a CDN.
- Optional: Cloudflare in front for CDN and WAF.

To confirm with Hostinger before go-live: the exact MySQL version, the Node.js version offered (22 LTS needed), and whether the plan allows outbound HTTPS (for PayPal and the breached-password check).

### Previous plan (superseded)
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

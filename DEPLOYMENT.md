# Deployment — Egypt Nilevia

Status: **Staging on Hostinger since 2026-12-01 (D-050).** Owner confirmed (Q9): domain **egyptnilevia.com**, hosting **Hostinger Cloud** with MySQL (D-027). Nothing is deployed yet; the go-live steps run in Phase 11.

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
- **Environment variables:** as listed in `.env.example`; `APP_URL=https://egyptnilevia.com`, a fresh `BETTER_AUTH_SECRET` and `CRON_SECRET`, `CLIENT_IP_HEADER` set to the header Hostinger's proxy (or Cloudflare: `cf-connecting-ip`) uses for the visitor IP, and `TRUSTED_PROXY_HOPS` set to the number shown in Settings → System health.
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

## 2a. Staging on the Hostinger temporary domain (D-050)
Owner decision 2026-12-01: staging runs now on the temporary address Hostinger gives the web app.

1. **Database:** Websites → (site) → Databases → create a MySQL database and user. Use a password of letters and digits only, so it needs no escaping in the URL.
2. **Web app:** Create site → Web App → Import Git repository → `egyptnileviaeg-oss/egyptnilevia`, branch `main`, **Use temporary domain**.
3. **Build settings:**
   - Framework: Next.js.
   - Node.js: 22.
   - Build command: `npm run build:hostinger`.
   - Package manager: npm.
   - Start: the Next.js default (`npm start`).
4. **Environment variables** (see `.env.example`):
   - `APP_URL=https://<temporary domain>`
   - `DATABASE_URL=mysql://<user>:<password>@127.0.0.1:3306/<database>` (use `127.0.0.1`, not `localhost`)
   - `DATABASE_CONNECTION_LIMIT=5`
   - `BETTER_AUTH_SECRET` and `CRON_SECRET`: 40 random letters and digits each.
   - SMTP variables and `EMAIL_FROM`.
   - `MEDIA_ROOT=/home/<user>/domains/<temporary domain>/media`
   - `SITE_NOINDEX=true`
   - `BOOTSTRAP_SUPER_ADMIN_EMAIL=<owner email>`
   - Do **not** set `NODE_ENV`: the build needs development packages, and `next start` sets production itself.
5. **First sign-in:** open the latest deployment's build log, find `bootstrap-super-admin`, and open the link (also emailed once cron sends mail). Choose a password and set up 2FA.
6. **Cron jobs** (Advanced → Cron Jobs, UTC). Each command is a curl call:
   ```
   curl -fsS -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<temporary domain>/api/cron/<job>
   ```
   - Every 5 minutes: `<job>` = `email`.
   - Every 5 minutes: `<job>` = `bookings`.
   - Daily at 01:00 UTC: `<job>` = `departures`.
7. **Check:** the home page in two languages, `/robots.txt` shows `Disallow: /`, sign in to `/dashboard`, upload one image, and receive one email.

Every push to `main` redeploys. Image uploads depend on sharp's prebuilt Linux binary; if an upload fails on Hostinger, check the runtime log first.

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

### Payments and media (Phases 7 and 9)
| Variable | Purpose |
|---|---|
| `PAYPAL_ENV` | `sandbox` (test money) or `live` |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | REST app keys from developer.paypal.com. PayPal stays off until both are set (D-053). |
| `PAYPAL_WEBHOOK_ID` | In the PayPal app add the webhook `https://<domain>/api/webhooks/paypal` with the events *Checkout order approved* and *Payment capture completed, pending, denied, declined, refunded, reversed*, then copy its id here. |
| `PAYMENT_PROOF_MAX_MB` | Largest transfer receipt a traveller can upload (default 8, at most 9). |
| `MEDIA_MAX_VIDEO_MB` | Largest video in the Video library (default 100). |

Steps to go live with PayPal: set the sandbox keys, switch PayPal on in Dashboard → Settings → Payments, make a sandbox payment and a refund, then change `PAYPAL_ENV` to `live` with the live keys and webhook id. Transfer receipts are stored under `MEDIA_ROOT/proofs/` and must be included in backups.

## 6. Backups and restore
- **Database (D-066):** Hostinger's own daily backups, plus `scripts/backup-db.sh` from a daily Hostinger cron job: a compressed `mysqldump` (single transaction, routines and triggers) written outside the web root with mode 600, keeping 14 days (`KEEP_DAYS`). Example cron command: `bash /home/u707223003/domains/<site>/public_html/scripts/backup-db.sh /home/u707223003/backups`. Copy one dump a week off the server (download from hPanel File Manager).
- **Media:** the `MEDIA_ROOT` folder is outside the build output; include it in Hostinger's file backups and download a copy monthly.
- **Restore:** create an empty database in hPanel, then `gunzip -c nilevia-YYYYMMDD-HHMM.sql.gz | mysql -h HOST -u USER -p NEW_DB`, point `DATABASE_URL` at it and redeploy (migrations are already applied in the dump; `prisma migrate deploy` is a no-op).
- Restore drill every quarter, recorded below.

| Date | Drill | Result |
|---|---|---|
| 2026-12-07 | Local MariaDB 11: full dump (1.2 MB) restored into an empty database; row counts compared for products (69), bookings (13), guides (8), media (84) | Identical counts, under 1 minute. Production drill to repeat on Hostinger after go-live. |

## 7. Go-live checklist (Phase 11)
The working checklist with owner and status is in `GO_LIVE.md`.

Domain + TLS, HSTS, DNS email records, PayPal live credentials + webhook registered, SMTP verified, legal pages reviewed and published, cookie consent live, sitemap submitted, robots allows production only (staging is `noindex` + basic auth), backups verified, monitoring alerts routed, Super Administrator accounts with 2FA, maintenance-mode tested, load test passed.

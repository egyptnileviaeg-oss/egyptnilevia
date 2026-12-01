# Setup — Egypt Nilevia

Status: Phase 2. Everything below works now.

## Prerequisites
- Node.js 22 LTS and npm (`.nvmrc`)
- Docker Engine / Docker Desktop with Compose (local MariaDB and Mailpit)
- Git

## First-time setup
```bash
git clone https://github.com/egyptnileviaeg-oss/egyptnilevia.git
cd egyptnilevia
cp .env.example .env.local          # set BETTER_AUTH_SECRET and CRON_SECRET; never commit .env*
docker compose up -d                # mariadb:11.4 (+ nilevia_test, nilevia_shadow) and mailpit
npm ci                              # also generates the Prisma client
npm run db:deploy                   # apply migrations
npm run db:seed                     # locales, USD, roles, destinations, categories, menus, payment methods
npm run dev                         # http://localhost:3000 → /en (or your browser language)
```
Mailpit (every outgoing email is captured): http://localhost:8025.
The Prisma CLI reads `DATABASE_URL` from `.env` (`mysql://nilevia:nilevia@localhost:3306/nilevia`); the app reads `.env.local` first.

After a container or machine restart, start Docker again before running tests: `docker compose up -d` (on a Linux host without a service manager, start the daemon first with `sudo dockerd &`).

Optional settings: `MEDIA_PUBLIC_BASE_URL` (see `.env.example`) for media hosted outside the app. Staff notification emails for contact and tailor-made requests go to the `notifications.enquiryEmail` company setting; without it, no notification is sent and enquiries are still stored in Dashboard → Customer Enquiries.

## Creating the first Super Administrator
```bash
npm run staff:create-super-admin -- --email you@example.com
```
Prints a one-time invitation link (72 hours). Open it, choose a name and password, sign in at `/dashboard/sign-in` and set up two-factor authentication with an authenticator app. Further staff are invited from Dashboard → Staff & Access.

## Common scripts
| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `build:preview` / `start` | Next.js (the build needs no secrets or database) |
| `npm run lint` / `typecheck` / `format` | Code quality |
| `npm test` | Unit tests (Vitest) |
| `npm run test:integration` | Integration tests: recreates `nilevia_test`, applies all migrations from zero, seeds, then tests auth, 2FA, RBAC, rate limits and constraints |
| `npm run test:e2e` | Playwright E2E + axe on a production build (`npm run build:preview` first; needs `docker compose up`) |
| `npm run i18n:check` | Fail on missing/empty UI strings or placeholder mismatches |
| `npm run db:migrate` | Create a new migration in development (`prisma migrate dev`, uses `nilevia_shadow`) |
| `npm run db:deploy` / `db:seed` / `db:studio` | Apply migrations / seed (idempotent) / browse data |
| `npm run staff:create-super-admin` | First Super Administrator invitation |
| `npm run brand:logos` | Regenerate logo variants from `brand/source/` |

## Scheduled jobs locally
Failed emails are retried by `POST /api/cron/email` (D-029):
```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/email
```
Booking jobs (Phase 4): `POST /api/cron/departures` creates departures from availability rules (run it once after adding rules, then daily), and `POST /api/cron/bookings` releases expired holds, cancels unpaid bookings past their deadline and moves bookings to In progress / Completed (every 5 minutes).

Booking settings (`company_setting` keys; defaults apply when absent): `booking.requirePrepayment` (false, D-041), `booking.paymentHoldHours` (24), `booking.requestHoldHours` (48), `booking.horizonDays` (400), `notifications.bookingEmail` (falls back to `notifications.enquiryEmail`).

E2E locally: the browser tests start `next start` with `APP_URL=http://localhost:3100`. Build with the same value (for example set `APP_URL=http://localhost:3100` in `.env.local` while running `npm run build:preview` and `npm run test:e2e`), otherwise prerendered pages carry the other address and the browser shows each language link twice.

## PayPal sandbox (Phase 9)
Create a sandbox app at developer.paypal.com, set `PAYPAL_ENV=sandbox`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, and register a webhook to `<public-url>/api/webhooks/paypal` to obtain `PAYPAL_WEBHOOK_ID`.

## Conventions
- Branches: `feature/<short-name>`, `fix/<short-name>`; PRs into `main`.
- Commits: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`…).
- Every session starts by reading `PROJECT_STATE.md`, `ROADMAP.md`, `DECISIONS.md`.

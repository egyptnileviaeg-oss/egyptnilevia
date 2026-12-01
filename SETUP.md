# Setup — Egypt Nilevia

Status: Phase 1. The commands under "Run the app" work now; database commands become valid in Phase 2.

## Run the app (Phase 1)
```bash
npm ci
npm run dev                  # http://localhost:3000 → /en (or your browser language)
npm run typecheck && npm run lint && npm test
npm run build:preview        # production build with the design-system preview enabled
npm run test:e2e             # starts `next start` on :3100 and runs Playwright + axe
```
Design-system preview: http://localhost:3000/en/design-system (and `/ar/design-system` for RTL).
If Playwright browsers are missing locally: `npx playwright install chromium`.

## Prerequisites
- Node.js 22 LTS and npm (version pinned via `engines` and `.nvmrc` in Phase 1)
- Docker Desktop / Docker Engine with Compose (local PostgreSQL, MinIO, Mailpit)
- Git

## First-time setup (valid from Phase 2)
```bash
git clone https://github.com/egyptnileviaeg-oss/egyptnilevia.git
cd egyptnilevia
cp .env.example .env.local          # fill in values; never commit .env*
docker compose up -d                # postgres:16, minio, mailpit
npm ci
npx prisma migrate dev              # apply migrations
npm run db:seed                     # locales, currencies, roles, destinations, menus
npm run dev                         # web on http://localhost:3000
npm run worker:dev                  # background jobs (separate terminal)
```
Local services: Mailpit UI at http://localhost:8025 (all outgoing email is captured), MinIO console at http://localhost:9001.

## Creating the first Super Administrator (Phase 2)
```bash
npm run staff:create-super-admin -- --email you@example.com
```
Prints a one-time invitation link; 2FA setup is required on first login.

## Common scripts (✓ = available now)
| Script | Purpose |
|---|---|
| ✓ `npm run dev` / `build` / `build:preview` / `start` | Next.js |
| `npm run worker:dev` (Phase 2) | Job worker with reload |
| ✓ `npm run lint` / `typecheck` / `format` | Code quality |
| ✓ `npm test` | Unit tests (Vitest) |
| `npm run test:integration` (Phase 2) | Integration tests against Docker PostgreSQL |
| ✓ `npm run test:e2e` | Playwright E2E + accessibility |
| ✓ `npm run i18n:check` | Fail on missing/empty UI strings or placeholder mismatches |
| `npm run db:migrate` / `db:seed` / `db:studio` (Phase 2) | Prisma |
| ✓ `npm run brand:logos` | Regenerate logo variants from `brand/source/` |

## PayPal sandbox
Create a sandbox app at developer.paypal.com, set `PAYPAL_ENV=sandbox`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, and register a webhook to `<public-url>/api/webhooks/paypal` (use a tunnel such as `cloudflared` locally) to obtain `PAYPAL_WEBHOOK_ID`.

## Conventions
- Branches: `feature/<short-name>`, `fix/<short-name>`; PRs into `main`.
- Commits: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`…).
- Every session starts by reading `PROJECT_STATE.md`, `ROADMAP.md`, `DECISIONS.md`.

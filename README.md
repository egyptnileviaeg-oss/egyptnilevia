# Egypt Nilevia

Premium multilingual tourism website, booking engine and tour-operator management platform for **EGYPT NILEVIA**.

**Status:** Phase 2 (database and authentication) complete, awaiting approval — see [`PROJECT_STATE.md`](PROJECT_STATE.md). Setup: [`SETUP.md`](SETUP.md).

```bash
docker compose up -d   # MariaDB + Mailpit
npm ci && npm run db:deploy && npm run db:seed
npm run dev            # http://localhost:3000 → redirects to /en (or your browser language)
# component preview: http://localhost:3000/en/design-system
```

## Project documents
| Document | Purpose |
|---|---|
| [PROJECT_STATE.md](PROJECT_STATE.md) | Current phase, audit findings, open questions and blockers. **Start here.** |
| [ROADMAP.md](ROADMAP.md) | Phases, tasks and exit criteria |
| [DECISIONS.md](DECISIONS.md) | Architecture decision log |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, routes, flows |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Data model |
| [FEATURES.md](FEATURES.md) | Feature inventory and status |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Brand, tokens, typography, components |
| [SECURITY.md](SECURITY.md) | Security and data-protection plan |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Environments, hosting, release, backups |
| [SETUP.md](SETUP.md) | Developer setup |
| [CHANGELOG.md](CHANGELOG.md) | Change history |

## Stack
Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · MySQL / MariaDB · Prisma 7 · Better Auth · Zod · React Aria Components · Nodemailer · Vitest · Playwright. Planned: React Hook Form, Serwist (PWA). Hosting: Hostinger Cloud, egyptnilevia.com.

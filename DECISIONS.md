# Architecture Decision Log

Each decision records context, the choice, alternatives considered and consequences. Status values: **Accepted**, **Proposed** (needs owner approval), **Superseded**.

---

## D-001 Greenfield monolith on Next.js App Router — Accepted
**Context:** The repository was empty (see `PROJECT_STATE.md`). The brief prefers Next.js + TypeScript + PostgreSQL + Prisma.
**Decision:** One Next.js application (modular monolith) serving the public site, customer portal, dashboard and APIs, plus one **worker process** from the same codebase for background jobs.
**Alternatives:** Separate frontend + API service (more deployment and auth complexity for a small team); headless CMS + separate booking service (splits data that must stay transactional, e.g. bookings and availability).
**Consequences:** One deployable image with two entrypoints (`web`, `worker`). Module boundaries are enforced by folder structure and lint rules, not network boundaries.

## D-002 Package versions — Accepted (updated Phase 1)
Exact versions pinned in `package.json`, verified by a passing build and test run on 2026-12-01: Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3 (via the `@tailwindcss/turbopack` loader the Next 16.4 scaffold uses), **TypeScript 5.9.3** (the version the Next.js 16.4 toolchain and typescript-eslint resolve to; TypeScript 7 is revisited later), react-aria-components 1.22.1, Vitest 5.1.2, Playwright 1.63.0, Node.js 22 LTS. Planned for later phases: Prisma 7.10 (**not** the 8.0 release candidate currently tagged `latest` on npm), Zod 4, React Hook Form 7, Better Auth 1.7, pg-boss 12, Serwist 9, Tiptap 3.
Next.js 16 specifics adopted: `proxy.ts` (formerly middleware), Cache Components and partial prefetching (scaffold defaults), `next/root-params` for the locale.

## D-003 PostgreSQL + Prisma, money as Decimal — Accepted
Money columns are `Decimal(14,2)` (`@db.Decimal`) with an explicit ISO-4217 `currency` column alongside. Arithmetic in application code uses `Prisma.Decimal` (decimal.js). Floating point is never used for money. Exchange rates are `Decimal(18,8)`.

## D-004 Authentication: Better Auth with database sessions — Accepted
**Decision:** Better Auth with the Prisma adapter. Database-backed sessions (revocable), email + password with email verification, password reset, rate limiting on auth endpoints, TOTP two-factor. **Staff accounts require 2FA**; staff are created only through invitations.
**Alternatives:** Auth.js (weaker credentials story, JWT-default), hand-rolled sessions (more security surface to own), hosted IdP such as Clerk/Auth0 (cost, data residency, less control over customer/staff separation).
**Consequences:** One `User` table with `kind = CUSTOMER | STAFF`. Staff permissions come from RBAC tables (D-005), not from the auth library.

## D-005 RBAC: roles → permissions, enforced server-side — Accepted
Permissions are string keys `resource:action` (e.g. `booking:confirm`, `payment:verify`, `settings:manage`) defined in code as a typed constant. Roles are DB records mapping to permission keys; 12 default system roles are seeded and custom roles can be created. A staff member can hold several roles; effective permissions are the union. Super Administrator holds the wildcard `*` and cannot be deleted or demoted by anyone but another Super Administrator. Every server action / route handler / service function calls `authorize(ctx, permission)`. Navigation is filtered by the same check, but hiding UI is never the protection.

## D-006 Localized routing — Accepted
- Public website and customer portal: `/{locale}/…` for `en, ar, ru, it, de, zh, es`. `/` redirects to the best match from cookie → `Accept-Language` → `en`.
- **Dashboard: `/dashboard/…` without a locale prefix.** Staff UI language comes from the staff member's preference. Reason: the PWA needs one stable scope (`/dashboard/`), and dashboard pages are never indexed so locale URLs add nothing.
- Slugs are per-locale (`ProductTranslation.slug`), unique per `(locale, slug)`.
- `zh` = Simplified Chinese (`zh-Hans` in `hreflang`/`lang` metadata). Open to adding `zh-Hant` later.

## D-007 Translation storage — Accepted
- **Dynamic content** (products, destinations, articles, FAQs, pages, email templates, legal pages): one translation table per translatable entity (e.g. `ProductTranslation`), keyed `(entityId, locale)`, with a `status` of `DRAFT | IN_PROGRESS | NEEDS_REVIEW | PUBLISHED`. Typed columns, not a generic key/value store, so queries, indexes and validation stay simple.
- **Static UI strings** (buttons, labels, validation messages): typed TypeScript catalogs per locale in `src/i18n/messages/`, loaded on the server through `next/root-params` (`getMessages()`), with no i18n library (see D-024). TypeScript fails the build if a locale misses a key, and a unit test also checks for empty strings and mismatched `{placeholders}`. A dashboard-editable override layer for UI strings is evaluated in Phase 8.
- **Missing translation behaviour:** a page in a locale whose translation is not `PUBLISHED` is excluded from sitemaps, listings and `hreflang`. A direct visit shows the English content with a clear "not yet available in {language}" notice, `noindex`, and a canonical to the English URL. It is never presented as a completed translation.
- **No machine-translation widgets or overlays.** Any AI- or machine-drafted text may only be stored as `DRAFT`/`NEEDS_REVIEW` (pending owner answer Q7).

## D-008 Single `Product` model for tours and excursions — Accepted (pending Q10)
Tours and excursions share pricing, availability, booking, media, SEO and translation needs. One `Product` model with `type = TOUR | EXCURSION`, rendered under `/tours` and `/excursions` respectively. Avoids duplicated tables, services and admin screens.

## D-009 Availability: rules materialised into departures — Accepted
Staff define `AvailabilityRule`s (weekly patterns, seasonal ranges, specific dates, start times, capacity, cut-off). A job materialises them into `Departure` rows for a rolling horizon (default 400 days). Staff overrides (close, block, change capacity) apply to individual departures. Bookings reference a `Departure`. Reason: inventory must be a concrete row to lock and count against; computing availability on the fly from rules cannot be made concurrency-safe.

## D-010 Overbooking prevention — Accepted
Seats are reserved with a single conditional `UPDATE departure SET seats_reserved = seats_reserved + :n WHERE id = :id AND status = 'OPEN' AND seats_reserved + :n <= capacity` inside the booking transaction; zero rows updated means sold out. A `CHECK (seats_reserved <= capacity)` constraint is the last line of defence. Unpaid holds expire (`BookingHold.expiresAt`) and a job releases them. Tested with parallel booking attempts in Phase 5.

## D-011 Background jobs: pg-boss on PostgreSQL — Accepted
Jobs (emails, image variants, departure generation, hold expiry, sitemap rebuild, reminders, exports) run on pg-boss in the worker process. Reason: no extra infrastructure (Redis) needed; jobs can be enqueued in the same transaction as the business write (transactional outbox). Revisit if throughput demands it.

## D-012 Media: S3-compatible storage with pre-generated variants — Accepted
Originals uploaded directly to object storage via short-lived presigned URLs after server-side authorization; the server then validates the real file type (magic bytes), size and dimensions before the asset becomes usable. Crop, focal point and rotation are stored as **non-destructive metadata**; a worker (sharp) generates AVIF/WebP/JPEG variants per usage ratio and width. Delivery through a CDN with a custom `next/image` loader. Default provider: Cloudflare R2 (no egress fees), MinIO locally. **Video:** no server-side transcoding in v1. Admins upload web-optimised MP4 (H.264) + optional WebM + poster; size/type/duration validated. A managed video service (e.g. Cloudflare Stream, Mux) can be added later behind the same `VideoAsset` model.

## D-013 Search: PostgreSQL full-text + trigram — Accepted
Generated `tsvector` columns on translation tables (`simple` config for ar/zh, language configs where PostgreSQL has them) plus `pg_trgm` for fuzzy matching and Chinese substrings. Sufficient for a catalogue of hundreds of products and articles. An external engine (Meilisearch/Typesense) is only introduced if relevance testing in Phase 2 shows it is needed.

## D-014 Revised phase order — **Accepted** (owner approved 2026-12-01)
**Context:** The brief orders Public Website (Phase 2) before Database & Authentication (Phase 3), while also requiring all website content to come from the database and forbidding placeholder content.
**Proposal:** Build the database foundation and authentication first, then the public website on real data. Translation, media and SEO data models are created with the schema from the start; their management UIs stay in their original later phases. See `ROADMAP.md` for the revised order.
**Consequence if rejected:** Phase 2 pages would need temporary hardcoded content that is replaced later — wasted work that conflicts with the "no placeholder" rule.

## D-015 Booking modes — Accepted (pending Q4)
Each product has `bookingMode = INSTANT | ON_REQUEST`. `INSTANT` reserves seats and returns `AWAITING_PAYMENT`/`CONFIRMED` based on payment rules. `ON_REQUEST` creates a `PENDING` booking without consuming confirmed inventory (a soft hold, configurable) until staff confirm. The reference site uses request-only booking; NILEVIA supports both.

## D-016 Payments — Accepted
- **PayPal:** Orders v2 API, server-side order creation and capture, webhook signature verification, idempotent webhook processing. Client-side approval never marks a payment as paid; only a verified capture or webhook does. Sandbox and live selected by environment variables.
- **Bank transfer, InstaPay, Vodafone Cash:** manual methods. Customer receives instructions + a unique payment reference, uploads proof; finance staff verify or reject with a reason. No automated InstaPay or Vodafone Cash integration is claimed.
- **Payment status is derived** from the ledger of verified `Payment` and `Refund` records against the booking total, never set by hand.

## D-017 Email — Accepted
SMTP via Nodemailer, sent from the job queue (never inline in a request). Templates stored per locale in the database (subject + body in a restricted Markdown/variable syntax), wrapped in a code-owned branded layout (React Email). Variables are whitelisted per template type and HTML-escaped.

## D-018 Rich text — Accepted
Tiptap editor; content stored as ProseMirror JSON; rendered to HTML on the server with an allow-list of nodes/marks. Images inside articles reference `MediaAsset` IDs, not raw URLs, so usage tracking works.

## D-019 PWA scope — Accepted
Serwist service worker scoped to `/dashboard/`. Precache static assets and the offline page; network-only for `/api/*`, server actions and any authenticated HTML/data. **No offline write queue in v1** — queued offline actions are only added for explicitly safe operations after Phase 10 review.

## D-020 Hosting baseline — Proposed (pending Q9)
Docker image deployed as `web` (≥ 2 instances) + `worker` on a managed container platform in an EU region (Frankfurt), managed PostgreSQL 16+ with point-in-time recovery, Cloudflare in front (CDN, WAF, DNS), R2 for media, a transactional SMTP provider. Serverless-only hosting (e.g. Vercel alone) is not chosen because the worker needs a long-running process; it remains possible for `web` with the worker hosted elsewhere.

## D-021 Phase 0 setup scope — Accepted
Phase 0 adds documentation and repository hygiene files (`.gitignore`, `.editorconfig`, `.env.example`, `README.md`). The Next.js scaffold is created at the start of Phase 1, where its versions are verified by a build (D-002) and where the design tokens it needs are defined. Scaffolding without verification would violate the "no untested claims" rule.

## D-022 Header uses the wordmark portion of the logo — Accepted (owner may override)
At header height (36–40 px) the full stacked lockup would render NILEVIA at about 10 px, which is illegible. The header therefore uses the EGYPT/NILEVIA lettering cropped from the supplied artwork (not re-typeset). The full lockup appears in the footer and other large placements; the boat mark is used for icons.

## D-023 Accessible UI primitives: React Aria Components — Accepted
One dependency provides accessible, RTL-aware and locale-aware behaviour for every interactive primitive the brief lists (select, combobox, date picker with calendar, number field, dialog, menu, tooltip, tabs, table, drop zone). Radix UI was not chosen because it has no date picker or combobox. Components are styled with our Tailwind tokens in `src/components/ui/`.

## D-024 No i18n library for UI strings — Accepted
Next.js 16's `next/root-params` gives every server component the current locale without prop drilling, so the platform owns a small typed catalog loader instead of adding next-intl. Client components receive the strings they need as props. Fewer dependencies, no client bundle cost, full compatibility with Cache Components. Revisit if ICU plural rules become necessary (the `Intl.PluralRules` API can be added to `src/i18n/format.ts`).

## D-025 UI string translations are drafts until reviewed — Accepted
The Arabic, Russian, Italian, German, Chinese and Spanish UI strings in Phase 1 (navigation, footer, buttons) were drafted by Claude, not by native speakers. They are tracked as **Needs Review** in `PROJECT_STATE.md` and must be reviewed before launch. Dynamic content (tours, articles) follows the status workflow in D-007.

## D-026 Design-system preview route — Accepted
`/{locale}/design-system` shows every token, logo variant and component for review and is the target of automated accessibility tests. It returns 404 in production unless the build sets `ENABLE_DESIGN_PREVIEW=true`, and is `noindex`.

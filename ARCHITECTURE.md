# Architecture — Egypt Nilevia Platform

Status: Phase 0 design. Decisions referenced as `D-0xx` are in `DECISIONS.md`.

## 1. System overview

> **Update (Phase 2):** the owner chose Hostinger Cloud (D-027). The production shape is one Next.js app + MySQL; there is **no separate worker** — emails go through an outbox sent inline and retried by a cron-called endpoint (D-029). The diagram below is the original plan; read "PostgreSQL" as MySQL and "worker" as cron endpoints.

```mermaid
flowchart LR
  subgraph Clients
    V[Visitors / customers<br/>browser]
    S[Staff<br/>browser + installed PWA]
  end
  CF[Cloudflare<br/>DNS · CDN · WAF]
  subgraph App["Next.js application (Docker image)"]
    W1[web instance]
    W2[web instance]
    WK[worker<br/>pg-boss jobs]
  end
  PG[(PostgreSQL 16+<br/>data · sessions · job queue)]
  R2[(S3-compatible storage<br/>Cloudflare R2)]
  PP[PayPal REST API<br/>+ webhooks]
  SMTP[SMTP provider]
  MON[Error monitoring<br/>Sentry-compatible]

  V --> CF --> W1 & W2
  S --> CF
  W1 & W2 --> PG
  WK --> PG
  W1 & W2 -- presigned upload URLs --> R2
  V -- media via CDN --> CF --> R2
  WK --> R2
  WK --> SMTP
  W1 & W2 <--> PP
  W1 & W2 & WK --> MON
```

- **web**: renders pages (React Server Components), handles server actions and `/api/*` route handlers.
- **worker**: same codebase, separate entrypoint; runs queued and scheduled jobs (D-011).
- **PostgreSQL** holds everything transactional, including sessions and the job queue, so a booking, its activity log and its "send confirmation email" job commit atomically.

## 2. Layered structure

Each request passes through the same layers. Lower layers never import from higher ones.

| Layer | Location | Responsibility |
|---|---|---|
| Routes / UI | `src/app/**` | Pages, layouts, server actions, route handlers. Thin: parse input, call a service, render. |
| UI components | `src/components/**` | Design-system primitives (`ui/`), and experience-specific compositions (`public/`, `customer/`, `dashboard/`). |
| Services (business logic) | `src/server/modules/<domain>/` | Use cases such as `createBooking`, `verifyPayment`. Perform authorization, validation (Zod), transactions, audit logging, job enqueueing. |
| Data access | `src/server/db/` + per-module `repository.ts` | Prisma client, query helpers, transaction helper. |
| Integrations | `src/server/integrations/` | PayPal, SMTP, S3, (later) monitoring. Wrapped behind interfaces so tests can replace them. |
| Shared | `src/lib/` | Pure utilities: money (Decimal), dates/time zones, slugs, i18n helpers, permission constants. |

Lint rule (eslint `no-restricted-imports` / boundaries): `src/app` and `src/components` may not import Prisma directly; only `src/server/**` may.

## 3. Repository layout (target)

```
.
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed/                    # roles, permissions, locales, currencies, 8 destinations
├── public/                      # static brand assets, PWA icons, fonts if self-hosted
├── brand/                       # logo source + variant generator (see brand/README.md)
├── src/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/          # public website
│   │   │   │   ├── page.tsx                     # homepage
│   │   │   │   ├── tours/ [slug]/
│   │   │   │   ├── excursions/ [slug]/
│   │   │   │   ├── destinations/ [slug]/
│   │   │   │   ├── travel-guide/ [category]/ [slug]/
│   │   │   │   ├── tailor-made-tours/
│   │   │   │   ├── book/[productSlug]/          # booking flow
│   │   │   │   ├── about/ contact/ faq/ search/ how-to-pay/
│   │   │   │   ├── track-booking/ saved/ leave-a-review/
│   │   │   │   ├── heritage/ the-nile/ deserts/ red-sea/   # theme pages (CMS)
│   │   │   │   └── legal/[slug]/                # privacy, terms, cookies, disclaimer, refunds
│   │   │   ├── (auth)/          # login, register, verify, reset
│   │   │   └── customer/        # customer portal (auth required)
│   │   ├── dashboard/           # staff platform, no locale prefix (D-006)
│   │   ├── api/
│   │   │   ├── webhooks/paypal/
│   │   │   ├── auth/[...all]/   # Better Auth handler
│   │   │   ├── uploads/         # presign + finalize
│   │   │   └── …                # JSON endpoints where server actions don't fit
│   │   ├── sitemap.ts  robots.ts  manifest.ts (dashboard manifest served under /dashboard)
│   ├── components/{ui,public,customer,dashboard}/
│   ├── server/
│   │   ├── auth/  rbac/  db/  jobs/  integrations/
│   │   └── modules/
│   │       ├── catalog/        # products, destinations, categories, options
│   │       ├── availability/   # rules, departures, overrides
│   │       ├── booking/        # quotes, bookings, holds, history
│   │       ├── payment/        # methods, payments, refunds, reconciliation
│   │       ├── customer/       # profiles, favourites, notifications
│   │       ├── enquiry/        # contact, tailor-made, booking enquiries
│   │       ├── content/        # pages, homepage sections, nav, blog, FAQ, testimonials, reels
│   │       ├── media/          # assets, variants, usages
│   │       ├── review/         # reviews + moderation
│   │       ├── marketing/      # coupons, newsletter, banners
│   │       ├── seo/            # metadata, redirects, structured data, link checks
│   │       ├── staff/          # staff, roles, invitations, audit
│   │       ├── i18n/           # translation status, completeness
│   │       ├── reporting/      # aggregates, exports
│   │       └── settings/
│   ├── lib/
│   ├── i18n/                   # locale config, negotiation, typed UI catalogs (messages/*.ts), formatting
│   ├── worker.ts               # worker entrypoint
│   └── proxy.ts                # Next 16 "proxy" (ex-middleware): locale negotiation; later redirects table, security headers
├── tests/
│   ├── unit/  integration/  e2e/
└── docs at repository root (*.md)
```

## 4. Route map

### Public (`/{locale}/…`, server-rendered, indexable)
| Route | Source of data |
|---|---|
| `/` | `HomepageSection` records (hero, featured products/destinations, experiences, why-us, reviews, reels, tailor-made CTA, journal, newsletter) |
| `/tours`, `/tours/[slug]` | `Product` (type TOUR) |
| `/excursions`, `/excursions/[slug]` | `Product` (type EXCURSION) |
| `/destinations`, `/destinations/[slug]` | `Destination` |
| `/travel-guide` (category filter `?category=`), `/travel-guide/[slug]` | `Article`, `ArticleCategory` |
| `/heritage`, `/the-nile`, `/deserts`, `/red-sea` | `Page` (key = theme) plus the theme's destinations (`THEMES` constant) and articles in the matching category |
| `/tailor-made-tours` | form → `Enquiry` (type TAILOR_MADE) |
| `/book/[productSlug]` | booking flow (one client component with 5 steps; prices and the booking come from server actions; `noindex`) |
| `/about`, `/contact`, `/faq`, `/how-to-pay`, `/search` | `Page`, `Faq`, `PaymentMethod`, search service |
| `/track-booking` | lookup by booking reference + email (rate-limited, no account needed) |
| `/saved` | favourites (account) or local list (guest) |
| `/leave-a-review` | review entry via secure token from a completed booking |
| `/legal/[slug]` | `Page` (key `legal-<slug>`); shows a notice and `noindex` until the text is reviewed (D-037) |
| `/newsletter/confirm`, `/newsletter/unsubscribe` | token links; the change happens only on a button press (D-039) |
| `/partners` | reserved, deferred (Q13) |

### Customer portal (`/{locale}/customer/…`, auth = CUSTOMER, `noindex`)
As built in Phase 5: `` (overview), `bookings`, `bookings/[reference]`, `payments`, `reviews`, `support`, `support/new`, `support/[reference]`, `notifications`, `profile`, `settings` (Security). Saved experiences stay at `/{locale}/saved`. Two-step sign-in: `/{locale}/login/verify`. Detail pages check ownership in `proxy.ts` before rendering, so another customer's reference answers 404. Every query filters by `customerId` (`src/server/modules/customer/`).

### Dashboard (`/dashboard/…`, auth = STAFF + 2FA, `noindex`, PWA scope)
Mirrors the brief's sidebar groups: Overview, Bookings, Tours & Excursions, Customers, Content, Media, Payments & Finance, Marketing, SEO, Staff & Access, Settings. Each route declares its required permission; the sidebar is generated from the same route registry, filtered by the user's permissions. As built in Phase 6: overview, bookings (list, `new`, `departures`, `[id]`, `[id]/print`), enquiries, products (`new`, `[id]?tab=`), availability, destinations, categories, media, customers, reviews, support, reports, staff (roles, invitations, activity, sign-ins), settings. Pages check the permission and services check it again with `authorize()`.

### API (`/api/…`)
- `auth/*` — Better Auth.
- `webhooks/paypal` — signature-verified, idempotent.
- `media/upload` — one image per request (multipart), same-origin, `media:create`, rate-limited (D-045). Files are served by `/media/[...key]`.
- `dashboard/bookings/export`, `dashboard/reports` — CSV downloads (`booking:export`, `report:export`), audited.
- `bookings/track` — rate-limited lookup.
- `account/export` — the signed-in customer's own data as a JSON download (GET, session only, 5 per hour).
- `availability?product=&from=&to=` — open departures or request dates for the booking calendar (GET, at most 62 days, no cache).
- `cron/email`, `cron/bookings` (every 5 minutes: request holds, unpaid bookings, trip days), `cron/departures` (daily: create departures from rules) — POST with `Authorization: Bearer CRON_SECRET`.
- `exports/*` — CSV streams, permission `*:export`.
- Most mutations use **server actions** (built-in origin checks) rather than public JSON APIs.

## 5. Key flows

### 5.1 Booking (instant mode)
```mermaid
sequenceDiagram
  participant C as Customer
  participant W as web (server action)
  participant DB as PostgreSQL
  participant J as worker
  C->>W: submit booking (departure, pax, options, travellers, coupon)
  W->>W: Zod validate · recompute price server-side
  W->>DB: BEGIN
  W->>DB: UPDATE departure SET seats_reserved += n WHERE capacity allows
  alt 0 rows
    W-->>C: sold out / choose another date
  else reserved
    W->>DB: INSERT booking (+ price/currency/product snapshots), travellers, hold(expiresAt)
    W->>DB: INSERT booking_event, enqueue job "booking.received"
    W->>DB: COMMIT
    W-->>C: booking reference + status AWAITING_PAYMENT / CONFIRMED
    J->>C: confirmation email
  end
```
Prices, discounts and totals are always recomputed on the server; client-sent amounts are ignored.

**As built (Phase 4):** MySQL instead of PostgreSQL and no worker: the emails are sent after the transaction commits, through the outbox (D-029). The seat `UPDATE` also checks that the departure is open and before its cut-off. Status after submit: instant → Confirmed (or Awaiting payment when prepayment is on, D-041); on request → Pending with places held (D-042). Code: `src/server/modules/booking/`.

### 5.2 Payment (PayPal)
Server creates the PayPal order for the booking's outstanding amount → customer approves → server captures → capture result **and** webhook (`PAYMENT.CAPTURE.COMPLETED`) recorded idempotently by PayPal capture ID → payment status recomputed from the ledger → booking moves to `CONFIRMED` if rules are met.

### 5.3 Manual payment (bank / InstaPay / Vodafone Cash)
Customer sees instructions + reference → uploads proof (private bucket) → `Payment(status=PENDING_VERIFICATION)` → finance staff with `payment:verify` approves (amount, date, reference) or rejects with reason → ledger recomputed → customer notified.

## 6. Internationalisation
- Locales: `en` (default), `ar` (RTL), `ru`, `it`, `de`, `zh` (Simplified), `es` — stored in a `Locale` table so availability can be toggled, but the code-level list is the source of truth for routing.
- `<html lang dir>` set per request; Tailwind logical properties (`ms-`, `pe-`, `start-`) used everywhere so RTL mirroring is automatic; directional icons flipped via a `rtl:` variant.
- Dates/numbers/currency formatted with `Intl` per locale; booking times always shown in **Africa/Cairo** with the zone stated.
- `hreflang` alternates include only locales whose translation is `PUBLISHED`, plus `x-default` → `en`.

## 7. Caching and rendering
- **As built in Phase 3 (D-034, D-035):** public reads in `src/server/modules/public` use `"use cache"` with `cacheLife("minutes")` and the `public-content` tag, behind `await connection()` so builds need no database. Detail pages check the record before streaming starts; `proxy.ts` also checks detail addresses (`exists.ts`) and rewrites unknown ones to the localized not-found page so they return a real 404.
- Public pages: React Server Components with Next.js caching; content changes call `revalidateTag()` for the affected entity tags (e.g. `product:123`, `homepage`). Catalogue pages are static-with-revalidation; availability and prices on booking steps are always dynamic.
- Customer and dashboard routes: dynamic, `Cache-Control: private, no-store`.
- Database: indexes defined in `DATABASE_SCHEMA.md`; dashboard aggregates use SQL aggregates over indexed columns, with a materialised daily summary table added if needed in Phase 6.

## 8. Media pipeline
**As built in Phase 6 (D-045):** single upload route, sharp validation and WebP variants (480/960/1600 and a main size up to 2400 px) on the server's disk under `MEDIA_ROOT`, served at `/media/…`. The presigned-upload design below remains the plan if storage moves to a bucket.

1. Client asks `uploads/presign` (permission `media:create`, declared type and size) → receives a presigned PUT URL to a quarantine prefix.
2. Client uploads directly to storage.
3. `uploads/complete` → server reads the object head and first bytes, verifies magic-byte type, size, pixel dimensions → creates `MediaAsset` → enqueues `media.process`.
4. Worker strips EXIF (keeps orientation), generates variants per **usage preset** (hero 16:9 & 21:9, card 4:5 / 3:2, banner, square, reel 9:16, OG 1.91:1) × widths (480–2560) × formats (AVIF, WebP, JPEG) honouring the stored crop/focal point.
5. Content references assets by ID with a `usage` slot; `MediaUsage` rows record every reference, so deletion shows a usage report and is blocked while published content uses the asset (soft delete → Trash).

## 9. Hero video and performance budget
- LCP element is the **poster image** (preloaded, AVIF/WebP, correct `sizes`), not the video.
- Video loads after first paint (`preload="none"`, started on idle/in-view), muted, `playsinline`, ≤ 8 MB 1080p H.264 + WebM, 720p variant for mobile; no autoplay when `prefers-reduced-motion` or `Save-Data`; static poster fallback on error.
- Budgets (75th percentile, mobile): LCP < 2.5 s, INP < 200 ms, CLS < 0.1; first-load JS on public pages < 150 KB gzip. Checked with Lighthouse CI in Phase 10.
- Fonts self-hosted via `next/font`, subset per script (Latin, Cyrillic, Arabic); Chinese uses system CJK font stacks (see `DESIGN_SYSTEM.md` §4) to avoid multi-MB downloads.

## 10. Observability and operations
- Structured JSON logs with request IDs; no secrets or personal data in logs.
- Error monitoring (Sentry-compatible SDK) for web and worker, PII scrubbing on.
- `/api/health` (liveness) and `/api/health/ready` (DB + storage + queue) for the platform; dashboard System Health page reads the same checks plus queue depth and failed jobs.
- Audit log (`AuditLog`) for sensitive actions; booking-specific history in `BookingEvent`.

## 11. Testing architecture
- **Unit (Vitest):** pricing, coupon rules, payment status derivation, availability rule expansion, permission resolution, slug/locale helpers.
- **Integration (Vitest + real MariaDB via Docker Compose, `npm run test:integration`):** services against a migrated database, including concurrent booking tests (N parallel transactions for the last seats).
- **E2E (Playwright):** the 17 scenarios in the brief (Part 21), in at least `en` and `ar`, desktop + mobile viewport.
- **CI (GitHub Actions):** typecheck, lint, unit, integration, i18n catalog completeness, Prisma migration check, build; E2E on PRs to `main`.

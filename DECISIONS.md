# Architecture Decision Log

Each decision records context, the choice, alternatives considered and consequences. Status values: **Accepted**, **Proposed** (needs owner approval), **Superseded**.

---

## D-001 Greenfield monolith on Next.js App Router — Accepted (worker part superseded by D-029)
**Context:** The repository was empty (see `PROJECT_STATE.md`). The brief prefers Next.js + TypeScript + PostgreSQL + Prisma.
**Decision:** One Next.js application (modular monolith) serving the public site, customer portal, dashboard and APIs, plus one **worker process** from the same codebase for background jobs.
**Alternatives:** Separate frontend + API service (more deployment and auth complexity for a small team); headless CMS + separate booking service (splits data that must stay transactional, e.g. bookings and availability).
**Consequences:** One deployable image with two entrypoints (`web`, `worker`). Module boundaries are enforced by folder structure and lint rules, not network boundaries.

## D-002 Package versions — Accepted (updated Phase 1)
Exact versions pinned in `package.json`, verified by a passing build and test run on 2026-12-01: Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3 (through `@tailwindcss/postcss` since D-050; first via the `@tailwindcss/turbopack` loader), **TypeScript 5.9.3** (the version the Next.js 16.4 toolchain and typescript-eslint resolve to; TypeScript 7 is revisited later), react-aria-components 1.22.1, Vitest 5.1.2, Playwright 1.63.0, Node.js 22 LTS. Planned for later phases: Prisma 7.10 (**not** the 8.0 release candidate currently tagged `latest` on npm), Zod 4, React Hook Form 7, Better Auth 1.7, pg-boss 12, Serwist 9, Tiptap 3.
Next.js 16 specifics adopted: `proxy.ts` (formerly middleware), Cache Components and partial prefetching (scaffold defaults), `next/root-params` for the locale.

## D-003 PostgreSQL + Prisma, money as Decimal — Accepted (database engine superseded by D-027; Decimal rule unchanged)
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

## D-011 Background jobs: pg-boss on PostgreSQL — Superseded by D-029
Jobs (emails, image variants, departure generation, hold expiry, sitemap rebuild, reminders, exports) run on pg-boss in the worker process. Reason: no extra infrastructure (Redis) needed; jobs can be enqueued in the same transaction as the business write (transactional outbox). Revisit if throughput demands it.

## D-012 Media: S3-compatible storage with pre-generated variants — Accepted
Originals uploaded directly to object storage via short-lived presigned URLs after server-side authorization; the server then validates the real file type (magic bytes), size and dimensions before the asset becomes usable. Crop, focal point and rotation are stored as **non-destructive metadata**; a worker (sharp) generates AVIF/WebP/JPEG variants per usage ratio and width. Delivery through a CDN with a custom `next/image` loader. Default provider: Cloudflare R2 (no egress fees), MinIO locally. **Video:** no server-side transcoding in v1. Admins upload web-optimised MP4 (H.264) + optional WebM + poster; size/type/duration validated. A managed video service (e.g. Cloudflare Stream, Mux) can be added later behind the same `VideoAsset` model.

## D-013 Search: PostgreSQL full-text + trigram — Superseded by D-027 (MySQL FULLTEXT indexes)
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

## D-017 Email — Accepted (delivery mechanism updated by D-029)
SMTP via Nodemailer, sent from the job queue (never inline in a request). Templates stored per locale in the database (subject + body in a restricted Markdown/variable syntax), wrapped in a code-owned branded layout (React Email). Variables are whitelisted per template type and HTML-escaped.

## D-018 Rich text — Accepted
Tiptap editor; content stored as ProseMirror JSON; rendered to HTML on the server with an allow-list of nodes/marks. Images inside articles reference `MediaAsset` IDs, not raw URLs, so usage tracking works.

## D-019 PWA scope — Accepted
Serwist service worker scoped to `/dashboard/`. Precache static assets and the offline page; network-only for `/api/*`, server actions and any authenticated HTML/data. **No offline write queue in v1** — queued offline actions are only added for explicitly safe operations after Phase 10 review.

## D-020 Hosting baseline — Superseded by D-027 (owner chose Hostinger Cloud)
Docker image deployed as `web` (≥ 2 instances) + `worker` on a managed container platform in an EU region (Frankfurt), managed PostgreSQL 16+ with point-in-time recovery, Cloudflare in front (CDN, WAF, DNS), R2 for media, a transactional SMTP provider. Serverless-only hosting (e.g. Vercel alone) is not chosen because the worker needs a long-running process; it remains possible for `web` with the worker hosted elsewhere.

## D-021 Phase 0 setup scope — Accepted
Phase 0 adds documentation and repository hygiene files (`.gitignore`, `.editorconfig`, `.env.example`, `README.md`). The Next.js scaffold is created at the start of Phase 1, where its versions are verified by a build (D-002) and where the design tokens it needs are defined. Scaffolding without verification would violate the "no untested claims" rule.

## D-022 Header uses the wordmark portion of the logo — Accepted (owner may override)
At header height (36–40 px) the full stacked lockup would render NILEVIA at about 10 px, which is illegible. The header therefore uses the EGYPT/NILEVIA lettering cropped from the supplied artwork (not re-typeset). The full lockup appears in the footer and other large placements; the boat mark is used for icons.

## D-023 Accessible UI primitives: React Aria Components — Accepted
One dependency provides accessible, RTL-aware and locale-aware behaviour for every interactive primitive the brief lists (select, combobox, date picker with calendar, number field, dialog, menu, tooltip, tabs, table, drop zone). Radix UI was not chosen because it has no date picker or combobox. Components are styled with our Tailwind tokens in `src/components/ui/`.

## D-024 No i18n library for UI strings — Accepted
Next.js 16's `next/root-params` gives every server component the current locale without prop drilling, so the platform owns a small typed catalog loader instead of adding next-intl. Client components receive the strings they need as props. Fewer dependencies, no client bundle cost, full compatibility with Cache Components. Revisit if ICU plural rules become necessary (the `Intl.PluralRules` API can be added to `src/i18n/format.ts`).

## D-025 UI string translations are drafts until reviewed — Superseded by D-030
The Arabic, Russian, Italian, German, Chinese and Spanish UI strings in Phase 1 (navigation, footer, buttons) were drafted by Claude, not by native speakers. They are tracked as **Needs Review** in `PROJECT_STATE.md` and must be reviewed before launch. Dynamic content (tours, articles) follows the status workflow in D-007.

## D-026 Design-system preview route — Accepted
`/{locale}/design-system` shows every token, logo variant and component for review and is the target of automated accessibility tests. It returns 404 in production unless the build sets `ENABLE_DESIGN_PREVIEW=true`, and is `noindex`.

## D-027 MySQL on Hostinger Cloud — Accepted (owner, 2026-12-01)
**Context:** The owner confirmed the domain `egyptnilevia.com` and hosting on **Hostinger Cloud**, which offers MySQL/MariaDB but not PostgreSQL, and runs Node.js apps without a separate long-running worker. Asked to choose, the owner picked "Hostinger Cloud with MySQL".
**Decision:** Prisma 7 with the `mysql` provider and the `@prisma/adapter-mariadb` driver (works with MySQL 8 and MariaDB 10.6+). Local development and CI use MariaDB 11.4 in Docker. Translations of the PostgreSQL design: string arrays → `Json`, `citext` emails → lowercased `VarChar(254)` normalised in code, `tsvector` search → `@@fulltext` indexes, long text → `@db.Text`/`MediumText`. CHECK constraints (seats, ratings, amounts) are added in the migration SQL and enforced by MySQL 8.0.16+ / MariaDB.
**Consequences:** Arabic and Chinese search uses MySQL FULLTEXT (ngram parser for Chinese if needed) instead of trigram matching. The exact MySQL version on the Hostinger plan must be confirmed before deployment (CHECK constraints need MySQL ≥ 8.0.16).

## D-028 Prices and charges in US dollars only — Accepted (owner, 2026-12-01, Q3)
All products are priced and charged in USD. The header currency switcher and the "converted estimate" display were removed; the `Currency` table holds only USD, payment methods accept USD. `Decimal(14,2)` money with an explicit currency column stays (D-003), so another currency can be added later without a schema change.

## D-029 Email outbox and cron instead of a worker — Accepted
**Context:** Hostinger Cloud has no separate worker process (D-027).
**Decision:** Every email is first written to `email_log` (status `QUEUED`) and then sent immediately within the request. If sending fails, the row stays queued and `POST /api/cron/email` (protected by `Authorization: Bearer $CRON_SECRET`, compared in constant time) retries rows older than two minutes, up to five attempts. Hostinger's cron calls the endpoint every few minutes. Later scheduled work (hold expiry, reminders, sitemap) follows the same cron-endpoint pattern.
**Consequences:** No Redis or job daemon to operate. A request that sends mail waits for SMTP (about a second); acceptable for verification, reset and invitation emails.

## D-030 Claude-written translations are final — Accepted (owner, 2026-12-01, Q7)
The owner decided: no external translators; the translations built into the site are final. UI strings for ar, ru, it, de, zh, es are written by Claude as complete, natural translations (never machine-translated with Google Translate) and published without a separate review step. The translation status workflow (D-007) still applies to database content edited later by staff.

## D-031 Fixed session lifetimes — Accepted
Better Auth's sliding refresh is disabled (`disableSessionRefresh`). Customer sessions last 30 days from sign-in; staff sessions last 12 hours from sign-in (set when the session is created and re-checked on every dashboard request). Signing in again starts a new session. Reason: the staff 12-hour cap must be absolute, and one setting covers both.

## D-032 BENU is a source of ideas only — Accepted (owner, 2026-12-01, Q2)
The owner's instruction: take ideas from BENU but all wording must be Egypt Nilevia's own. No BENU text or images are copied or scraped. Structure (for example the four experience types) informs our own original categories: *Sea & Islands*, *Desert Adventures*, *Culture & Heritage*, *Relaxed Escapes*.

## D-033 Staff dashboard language — Accepted
The dashboard is in English only (staff-facing). Customer-facing pages and emails are in all 7 languages. Staff emails (invitation, staff password reset) are English.

## D-034 Public pages read the database at request time, cached for minutes — Accepted
**Context:** With `cacheComponents`, data read during `next build` would bake content into the build and require a database for every build (Vercel previews have none).
**Decision:** Public read models (`src/server/modules/public/queries.ts`) are pure functions over Prisma. `src/server/modules/public/index.ts` wraps each one in `"use cache"` with `cacheLife("minutes")` and the tag `public-content`, behind `await connection()` so nothing is read at build time. Pages render a static shell and stream the data inside `<Suspense>`. Dashboard edits (Phase 7) call `revalidateTag("public-content")` to show changes at once.
**Consequences:** Builds need no database or secrets (verified). Content edits appear within minutes even before the CMS triggers revalidation. Visibility rules (D-007) live in one place: a record is shown only if it is published and its translation in the current language is published; there is no fallback to English.

## D-035 Real 404 status for unknown detail pages — Accepted
**Context:** Partially prerendered pages send their static shell first, so a `notFound()` during streaming can only add `noindex`; the status stays 200 (a "soft 404" for search engines).
**Decision:** `proxy.ts` checks detail addresses (`/destinations/…`, `/tours/…`, `/excursions/…`, `/travel-guide/…`, `/legal/…`, about and theme pages) with one indexed lookup before rendering. A missing or unpublished record is rewritten to the localized 404 page, which answers with status 404. If the check fails (database unavailable), the request continues and the page itself shows the 404 content with `noindex`. The detail pages also check before their Suspense boundary (`instant = false`).
**Consequences:** One extra indexed query per detail-page request.

## D-036 No cookie banner while only necessary cookies are used — Accepted
The site sets only strictly necessary cookies: the language preference and, after sign-in, the session cookie. No analytics, advertising or third-party cookies are loaded, so no consent banner is shown. If analytics or marketing tools are added later, a consent banner must come first. The footer "Cookie preferences" link opens the cookie policy.

## D-037 Legal pages wait for a recorded legal review — Accepted
Legal texts (privacy, terms, cookies, disclaimer, refunds) are published only when `legalReviewedAt` is set on the translation. Until then `/legal/{slug}` explains that the document is being finalised, offers the contact page, is `noindex` and is left out of the sitemap. The owner supplies or approves the texts (Q11); no legal text is invented.

## D-038 Seeded editorial copy is written once — Accepted
`prisma/content/{locale}.ts` holds original Egypt Nilevia copy in all 7 languages (destination introductions, best time to visit and descriptions; homepage sections; about, how to pay and four theme pages; travel-guide theme descriptions). The seed writes each item only when it is missing, so later dashboard edits are never overwritten. A destination is published in the seed run that first writes its copy; if staff unpublish it later, it stays unpublished. The "why choose us" homepage section is seeded **disabled**: it needs facts only the owner can confirm.

## D-039 Newsletter links act on a button press — Accepted
Confirmation and unsubscribe links open a page with a button; the change happens only when the button is pressed. Mail scanners that open links automatically therefore cannot subscribe or unsubscribe anyone. One token per subscriber (stored hashed) confirms and later unsubscribes.

## D-040 Seats are counted per booking, infants included — Accepted
**Context:** A departure has a fixed number of places (boat seats, vehicle seats). Infants are usually free but still take a place.
**Decision:** Every booking records `seats` (all travellers, infants included) and a `seatState`: `NONE`, `HELD` (places kept for a while) or `RESERVED`. Places are taken with one conditional `UPDATE` on the departure (D-010) inside the booking transaction, and a CHECK constraint keeps `seatsReserved + seatsHeld <= capacity`. Cancelling or an expired hold gives the places back. 12 parallel bookings for 3 places were tested: exactly 3 succeed.
**Consequences:** Capacity is always exact. A product sold per group still uses one place per traveller.

## D-041 Online prepayment is off until payments exist — Accepted (working assumption, Q5)
**Context:** Online payment arrives in Phase 9, and deposit rules are still open (Q5).
**Decision:** The setting `booking.requirePrepayment` (default `false`) decides what a confirmed booking needs. Off: an instant booking is **Confirmed** at once and a request becomes **Confirmed** when staff accept it; the customer pays by the method they chose, as arranged with staff. On: bookings go to **Awaiting payment** with places held for `booking.paymentHoldHours` (24); unpaid bookings are cancelled automatically and the places released. The deposit amount is already calculated and stored on each booking.
**Consequences:** The site can take bookings before Phase 9 without pretending to take money. Turning prepayment on needs no code change.

## D-042 What makes a product bookable online — Accepted
A product shows **Book now** (instant) or **Request to book** (on request) only when it has a price and either open departures (instant or on request) or, for on-request products without departures, any date from the cut-off onwards. Otherwise the product page offers the enquiry form, as before. Request bookings hold places for `booking.requestHoldHours` (48); if staff have not answered by then the places are released and the request stays open, and confirming it later takes places again (or reports that the date is full). A coupon use is counted inside the booking transaction and released on cancellation. The booking pages need JavaScript (the calendar and live price); without it the page still offers the enquiry form.

## D-043 Guest bookings join the account with the same confirmed email — Accepted
**Context:** Many travellers book as guests first and create an account later, or book while signed out.
**Decision:** When a customer with a **verified** email opens their account overview or bookings list, guest bookings (no account) whose contact email matches are linked to the account. Unverified accounts claim nothing, and a booking already linked to an account is never moved. Bookings made while signed in are linked at once.
**Consequences:** One indexed update on those two pages. Someone who controls a mailbox sees the bookings made with it, which is the same trust Track Booking already places in the email address.

## D-044 Support requests, cancellations and deletion are handled by staff — Accepted
**Context:** The brief asks for support tickets, cancellation from the account and a deletion request; cancellation and refund terms are still open (Q11), and some records must be kept by law (Q6).
**Decision:** Customers send support requests of four kinds: general, about a booking, cancellation request and account deletion request. A cancellation request never cancels anything by itself: staff reply with the conditions and cancel from the booking page. There is at most one open cancellation request per booking and one open deletion request per account. Staff answer in Dashboard → Customer Support (`support:view`, `support:reply`); a reply notifies the customer in the account and by email in their language. Data export is self-service (JSON).
**Consequences:** No automatic refunds or deletions before the policies are confirmed. Currency stays USD only (Q3), so the account shows a fixed currency instead of a switcher. The printable booking summary is labelled as not a tax invoice until Q6 is answered. Two-step sign-in is optional for customers (required for staff).

## D-045 Media files live on the server's disk — Accepted
**Context:** Product photos are needed now (Phase 6), Hostinger Cloud has persistent disk, and the owner chose Hostinger without a separate object store (Q9).
**Decision:** Uploads go to `POST /api/media/upload` (same-origin, staff session, `media:create`, rate-limited, size-capped by `MEDIA_MAX_UPLOAD_MB`). The file is decoded with sharp and refused unless it really is a JPEG, PNG, WebP, AVIF or HEIF image of at least 320 × 200 pixels. It is turned upright, stripped of metadata (camera location included) and stored as WebP at a main size (up to 2400 px) and 480/960/1600 px widths under `MEDIA_ROOT/images/<asset id>/<seo-name>.webp`. The app serves them at `/media/<key>` with long cache headers; setting `MEDIA_PUBLIC_BASE_URL` points image URLs at a CDN that mirrors the same keys. The same file uploaded twice is recognised by its checksum and reused. An image used by a product or destination cannot be deleted.
**Consequences:** No extra service to run. On Hostinger `MEDIA_ROOT` must be a folder outside the app directory so deploys keep it, and it must be in the backups. Crops, focal points, folders and the Trash remain Phase 7.

## D-046 Staff bookings use the customer booking engine — Accepted
A booking made in Dashboard → New booking goes through the same `createBooking` service as the website: prices, availability, places and coupons are calculated on the server the same way. It needs `booking:create`, is not subject to the visitor rate limit, is recorded with source `dashboard`, is assigned to the staff member who made it, and its history records who made it. Made from an enquiry, it needs `enquiry:convert` as well; the enquiry becomes **Converted** and links to the booking.

## D-047 "Own bookings" means bookings assigned to you — Accepted
Roles with `booking:view_own` but not `booking:view` (Sales Agent) see only bookings assigned to them, in the list, the detail page, the voucher and the export. Assigning needs `booking:assign`; only active staff who can see bookings can be chosen.

## D-048 Changing live texts needs publishing rights — Accepted
Saving the text of a published product or destination language, or publishing a language, needs `product:publish` / `destination:publish`; editors without it can work on drafts only. A product goes live only with a price, a cover photo and a published English text; a destination only with a hero image and a published introduction. A destination used as the main destination of a product, or a category in use, cannot be archived or deleted. Dashboard changes refresh the public pages at once (cache tag `public-content`).

## D-049 Company details and booking timings are settings — Accepted
Settings → General stores company name, email, phone, WhatsApp, address and licence number, where enquiry and booking notices are sent, the payment hold, the request hold and how far ahead departures are created, and the social links (https only). They are kept in the `company_setting` and `social_link` tables (no schema change), need `settings:manage` and are audited. Secrets (SMTP, PayPal) stay in environment variables.

## D-050 Staging on Hostinger now; webpack builds; database steps run in the build — Accepted
**Context:** On 2026-12-01, after Phase 6, the owner asked to deploy to Hostinger on its temporary domain instead of waiting for Phase 11. Hostinger web apps cannot run npm commands over SSH, and Next.js 16.3.3 and newer must be built with webpack there (Hostinger help centre, October 2026).
**Decision:**
- Production builds use `next build --webpack` everywhere (CI, previews, Hostinger), so the tested build is the deployed one. Tailwind runs through PostCSS (`@tailwindcss/postcss`), which serves both Turbopack (dev) and webpack.
- The Hostinger build command is `npm run build:hostinger`: `prisma migrate deploy`, the idempotent seed, the first-admin bootstrap, then the build.
- `BOOTSTRAP_SUPER_ADMIN_EMAIL`: while nobody holds the Super Administrator role, each build creates a single-use invitation (72 hours), queues the email and prints the link in the build log, which only the hosting account can read.
- `SITE_NOINDEX=true` on staging: robots.txt disallows everything and every response carries `X-Robots-Tag: noindex, nofollow`.
- Hostinger's build servers run glibc 2.28 (first deploy, 2026-12-01). Next.js's native compiler needs 2.29, so Next uses its WebAssembly compiler there. The config is therefore plain JavaScript (`next.config.mjs`; a TypeScript config failed to load under that compiler), and `@next/swc-wasm-nodejs` is a pinned dependency. The full build, `next start` and sharp were tested on AlmaLinux 8 (glibc 2.28) with Node 22.
- Hostinger's MariaDB 11.8 sessions came up with client and connection collations that disagree (11.x maps utf8mb4 to `utf8mb4_uca1400_ai_ci` by default), so every `LIKE` failed with error 1267 and public pages did not load. Each pooled connection now runs `SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci`, the tables' collation (`src/server/db.ts`). Reproduced and verified on MariaDB 11.8.9.

**Consequences:** The staging database is a real Hostinger MySQL database and can become production in Phase 11 or be replaced. The Phase 11 go-live keeps the same build command and drops `SITE_NOINDEX`.

## D-051 Content collections, media Trash and scheduled articles — Accepted
**Context:** Phase 7 gives staff the homepage, pages, articles, FAQs, testimonials, reels, banners, menus and the media library without code changes.
**Decision:**
- Small content types (FAQs, testimonials, reels, banners, menu links, travel-guide categories, tags, authors) share one editor; each keeps its texts as per-language JSON. A language counts as published only when its required fields are filled (D-007).
- Photos and videos record where they are used (`media_usage` plus covers, galleries and heroes). A file in use cannot go to the Trash; the Trash can be emptied by staff with `media:delete`.
- Crops and rotations make a new version from the stored original, so earlier edits never degrade the image; the focal point sets how photos are cropped on the website.
- Videos (MP4 or WebM, recognised by their first bytes) are stored like photos and served with byte ranges; size limit `MEDIA_MAX_VIDEO_MB` (default 100). Reels may instead embed YouTube (privacy-enhanced domain) or Vimeo.
- Scheduled articles are published by the existing `/api/cron/bookings` job, which then refreshes the website.
**Consequences:** No new cron entry on Hostinger. Large video libraries should move to a CDN later (Phase 10 review).

## D-052 Email wording stays in code; the dashboard previews it — Accepted
**Context:** Phase 8 asks for localized email templates and evaluates editable UI strings.
**Decision:** Customer emails are written in all 7 languages in code and reviewed in Settings → Email templates, which renders every email in every language in a sandboxed frame. Staff do not edit email or interface wording in the dashboard: edits there would bypass review and could break placeholders or right-to-left layout. Content that changes often (pages, articles, FAQs, homepage) is already editable per language.
**Consequences:** Changing an email's wording is a code change with tests. The translation manager covers database content, not interface strings.

## D-053 PayPal keys in the environment; online payment off until set — Accepted
**Context:** Phase 9 adds PayPal (Orders v2) next to the manual methods (bank transfer, InstaPay, Vodafone Cash, cash on site).
**Decision:**
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` and `PAYPAL_ENV` (`sandbox` or `live`) live only in the hosting environment. PayPal cannot be switched on in Settings → Payments until the keys exist.
- The server creates the order (amount worked out on the server: the deposit or the balance) and captures it when the traveller returns. A payment counts only after PayPal reports the capture as COMPLETED. The webhook (`/api/webhooks/paypal`, each delivery verified with PayPal and stored once in `webhook_event`) completes payments when the traveller never returns, and records refunds or reversals made in the PayPal account.
- Refunds of PayPal payments go back through PayPal. For the other methods, staff send the money themselves and then record the refund.
**Consequences:** Sandbox first, live by changing two variables. No card data touches the website.

## D-054 Pay links without an account — Accepted
**Context:** Most travellers book as guests (D-043) and must be able to pay later.
**Decision:** Each booking has a pay page `/{locale}/pay/{reference}?k={key}`. The key is an HMAC of the reference with the server secret, so only the emailed link (or Track Booking after reference and email match, or the customer account) opens it. The page shows what is owed, offers the deposit or the full balance, PayPal, and the transfer details with a form for a receipt or transaction number. It is never indexed and sends no referrer.
**Consequences:** Rotating `BETTER_AUTH_SECRET` invalidates old pay links; travellers can still reach the page through Track Booking.

## D-055 Payment status comes only from payment records — Accepted (deposit rule is a working assumption, Q5)
**Context:** Payments arrive from several channels and may be checked, rejected or refunded later.
**Decision:**
- `amountPaid`, `amountRefunded` and `paymentStatus` are recomputed from the payment and refund records in the same transaction as every change (row lock on the booking). Only received payments and completed refunds count.
- A booking waiting for payment is confirmed when the deposit (set per product) or, without a deposit, the full total is received. Held places then become reserved.
- A transfer the traveller reported keeps the booking from being cancelled at the payment deadline until staff approve or reject it. Approving counts the money; rejecting emails the traveller the reason.
- Transfer receipts are stored privately (`proofs/` in the media folder, never served publicly) and opened only by staff with `payment:view`.
- A cancelled booking whose money is fully refunded becomes Refunded.
**Consequences:** Payment numbers cannot drift from the records. Deposits stay off unless a product has one (Q5 default: full payment).

## D-056 Receipts are printable pages, not generated PDFs — Accepted (until Q6)
**Context:** The brief mentions PDF receipts and invoices. Server-side PDFs would need embedded fonts for Arabic, Chinese and Cyrillic, and tax-invoice rules are still open (Q6).
**Decision:** The receipt is a page (`/{locale}/pay/{reference}/receipt`) that the browser prints or saves as PDF in the traveller's language. It lists received payments and refunds and says it is not a tax invoice. Finance exports every payment and refund as CSV for the accountant.
**Consequences:** If ETA e-invoices are required (Q6), invoices are added as a separate document with the company's legal details.

## D-058 Starter catalogue from owner-chosen listings: facts yes, copy no — Accepted (2026-12-02)
**Context:** The owner asked to fill the site with 22 tours and 43 excursions from three other operators' pages, copying their text, photos and prices.
**Decision:** We took facts only (places, stops, duration, inclusions and the USD prices shown) and wrote original descriptions in all 7 languages. No text or photos were copied; products use the no-image panel until licensed photos are uploaded. Prices are used only where a page showed USD; others show "price on request". Each product sits under its departure city. The seed (`prisma/catalog/`) creates a product only when its code is missing, published with `needsReview` set, so dashboard edits are never overwritten.
**Consequences:** Staff should review prices, inclusions and photos in the dashboard. Deleting a starter product and redeploying recreates it; set it to draft instead.

## D-059 Admin dashboard redesign: shell first, then module by module — Accepted (2026-12-02)
**Context:** The owner asked for a full dashboard redesign (navy #061B35/#102B4C, #F5F7FA canvas, grouped collapsible sidebar, richer header, complete actions in every module).
**Decision:** Admin colours are separate tokens (`admin-900`, `admin-800`, `admin-canvas`) so the public site is untouched. The shell (DashboardShell, DashboardNavList) and the shared page parts in `dashboard/(app)/ui.tsx` were restyled first so every page inherits the look; module work follows in phases R3–R10. The sidebar collapse preference is kept in localStorage; the header "Create" menu lists only real creation pages the user may open. Features not yet built stay off the menus (ROADMAP).
**Consequences:** A module is only marked done when its missing actions exist and are tested, not when its look changes.

## D-060 Dashboard visual polish through scoped tokens and shared parts — Accepted (2026-12-02)
- **Context:** The owner asked for a premium look on every dashboard page (navy, royal blue, soft blue, sky, teal, mint, lavender, ivory; no gold) with no change to layout or behaviour.
- **Decision:** Add the palette and two shadows as Tailwind tokens, put dashboard-wide rules (tables, inputs, menus, drop areas, focus rings, reduced motion) in one `@layer components` block scoped to `.admin-ui`, and restyle the shared dashboard parts (`ui.tsx`, `form-bits.tsx`, shell, sidebar). A new `StatTile` gives metric cards a tinted icon chip. Public-site components are untouched.
- **Consequences:** One place to tune the look; pages pick it up without edits. Rules scoped to `.admin-ui` cannot leak to the public site.

## D-061 Dashboard visual polish, round 2: Overview composition and richer shared parts — Accepted (2026-12-03)
- **Context:** The owner found round 1 too plain and asked for the look of their own cinematic dashboard mock-up, on every page, visual only.
- **Decision:** The Overview gets a Nile banner (cropped from the owner's own mock-up image, stored next to the page), KPI cards with change against the previous period and sparklines, a daily chart, the next booked departures with cover photos, quick-action tiles and recent staff activity. All figures come from the database through a read-only `overviewExtras` query; nothing is sample data, and sections follow the viewer's permissions. Shared parts get a banded page header, filter bars as cards, richer sidebar and header, and dashboard drop areas. Drop-area rules are unlayered so they win over the shared component's utility classes without editing it.
- **Consequences:** The banner can be swapped for a licensed photograph by replacing `src/app/dashboard/(app)/nile-banner.webp`. Notifications and global search were left out because there is no feature behind them yet (no fake controls).

## D-062 Filter dropdowns, integrations managed in the dashboard — Accepted (2026-12-03)
- **Context:** The owner asked for filters as dropdown menus on every page, menus that close on an outside click, a modern sidebar scroll bar, photos for more homepage sections, and one Integrations page for Google Analytics, Search Console, PayPal, bank transfer, InstaPay and Vodafone Cash with keys entered in the dashboard.
- **Decision:**
  - `FilterTabs` renders a `<details data-menu>` dropdown (still plain links, so filters keep working without JavaScript); the shell closes any open `data-menu` on outside click, Escape or after a choice.
  - Integrations are stored as company settings `integration.<id>`; secret fields are encrypted with AES-256-GCM (key from INTEGRATIONS_SECRET or BETTER_AUTH_SECRET), never sent back to the browser and never written to the audit log. A saved PayPal row wins over the PAYPAL_* environment variables, which stay as a fallback.
  - Google Analytics loads only after the visitor accepts statistics cookies (prompt in all 7 languages). Search Console uses the HTML-file method: the proxy serves `/google….html` from the saved file name.
  - Bank transfer, InstaPay and Vodafone Cash have no public payment API, so their cards show status and link to the account details in Payment configuration; staff confirm those payments as before.
  - Why us, tailor-made call to action and newsletter sections can now carry a photo.
- **Consequences:** Changing the encryption key makes saved secrets unreadable; the page then asks for them again.

## D-063 Per-person prices, in-tab photo uploads and the navy, teal and gold dashboard palette — Accepted (2026-12-07)
- **Prices** are always per traveller: Adult, Child and Infant in US dollars, with optional season dates. The price editor no longer shows a staff label, group size or priority; saving clears label and group size on every row. Group size is product capacity only (Settings: fewest and most travellers) and never changes the price. The Settings tab always saves the pricing model as per person; older group-priced products switch when their settings are next saved.
- **Photos** are uploaded, replaced, deleted and reordered inside each tour's Photos tab and saved straight away; the media library stays an optional source.
- **Same-origin check** for uploads accepts the request host, `X-Forwarded-Host`, `Host` and `APP_URL`, so it works behind Hostinger's proxy, where the request URL carries an internal host.
- **City filter** on the tours and excursions list matches the main destination or any linked destination.
- **Palette** (owner, supersedes D-059's "no gold"): navy #0B1F35 / #12304A, ocean teal #147D80 (#0F6669 for accent text, for contrast), champagne gold #C5A46D as sparing accents, background #F5F6F8, borders #E7EBF0. Applied through the admin tokens so every page follows.

## D-064 Luxury redesign: fixed header with Tours mega menu, city Travel Guides, Tour Calendar, Blog at /blog — Accepted (2026-12-07)
- **Palette and type** (owner): navy #071B30 / #0B2742 / #123F5A, teal #167C80, champagne #B99A65 only as accents, white, #F7F8FA, #E9EDF1, text #192C40 and #718092 (muted text is rendered #637387 on the website and #5B6B7D in the dashboard, the nearest shades that pass WCAG AA 4.5:1). No beige, cream or gold section backgrounds. Cormorant Garamond for headings, Inter for body. Applied through the public and admin tokens in `globals.css`.
- **Header** is a fixed structure (Home, Tours, Destinations, About Us, Contact, Blog, plus Plan Your Trip), not the Navigation editor; the Navigation editor still drives the footer menus. The desktop Tours mega menu links to All Tours, All Excursions, Tailor-Made Tours, Travel Guide and Tour Calendar, and shows featured experiences chosen in Content → Tours Mega Menu (company setting `nav.megaMenu`: product ids in order, limit 1–6, optional photo override). This list is separate from the homepage's featured tours. Mobile uses a drawer with a Tours accordion.
- **Travel Guide** now means city guides (`TravelGuide`, one per destination, with per-language title, slug, intro, reorderable and hideable sections, SEO, draft/published status, and a gallery with per-language captions and alt text). A slug change of a published language stores a 301 in `Redirect`. Blog articles moved from /travel-guide to **/blog**; old article URLs redirect there.
- **Tour Calendar** lists only real OPEN departures (excluding blackouts, cut-off and full ones); there are no invented dates. "Book this date" opens the experience page, because the booking page has no date parameter yet.
- **Homepage** gains a `travel_guide` banner section (added by the migration after "Where to go"), hero mobile image, video/photo mode, overlay strength and focus point. Hero video never loads on phones, with reduced motion or with Save-Data.
- **Categories** get a cover photo, description per language and a "Show in Find your kind of trip" switch; **destinations** get a Featured flag (featured first).

## D-065 Premium catalogue and content: one tour card, uploads everywhere, homepage builder workspace — Accepted (2026-12-07)
- **One card** (`ProductCard` in `components/public/Cards.tsx`) renders every tour and excursion on the website; listings use `ProductGrid`. The card's save heart sends signed-out visitors to sign in.
- **Uploads**: dashboard photo and video fields upload from the computer (`MediaPicker`, `GalleryUploader`); choosing from the Media page is no longer offered in editors. The Media section stays for management.
- **Product videos** are `ProductMedia` rows whose asset is a VIDEO, ordered after the photos (sort order from 1000); the tour page shows them in their own section.
- **Homepage featured tours/excursions**: optional hand-picked `settings.productIds` in order; when empty, products marked Featured are shown as before.
- **Blog SEO**: per-language focus keyword, canonical address (https:// or a site path) and noindex; per-article social sharing photo (`ogAssetId`, falls back to the cover). Noindex or canonicalised articles are left out of the sitemap. "New article" creates an empty draft in the first blog category.
- **Pages** carry `galleryAssetIds` (photo carousel, up to 30). The seed replaces the English texts of the six website pages only while nobody has edited them in the dashboard (no `page.translation` audit entry).
- **City guides**: the seed adds an English starter guide (published) for each destination without a guide; other languages are added in the dashboard. Guides never overwrite existing ones.
- **Palette**: navy #071C2E / #0D2C45 / #153D59 (owner, supersedes the D-064 navy values).

## D-066 Phase 10: dashboard-only PWA, security headers, SEO tools, backups — Accepted (2026-12-07)
- **PWA for the dashboard only** (owner): manifest and service worker are linked from the dashboard layout; the public website is not installable. The worker caches only the offline page and icons; dashboard data is always live. The profile menu holds My account, View website, Install app (browser prompt where supported, instructions on iPhone) and Sign out.
- **Security headers** in `next.config.mjs`; HSTS and `upgrade-insecure-requests` only when `APP_URL` is https. Nonce-based script CSP is deferred because it conflicts with prerendered page shells.
- **Redirect Manager** stores 301s in `Redirect`; they apply to missing detail addresses and to old addresses without a language prefix (a live page always wins).
- **SEO overview** flags published texts without a search description (articles and guides fall back to their summary), search titles over 60 characters and photos without English alt text.
- **Backups**: `scripts/backup-db.sh` for a daily Hostinger cron job (14 days kept, outside the web root), with restore steps and a drill log in DEPLOYMENT.md.

## D-067 Website, CMS, branding and dashboard enhancements — Accepted (2026-12-07)
- **Legal pages** (Privacy, Terms, Cookie Policy, Disclaimer, Refund & Cancellation, Cookie Preferences) are seeded in all 7 languages, written for Egyptian law (Personal Data Protection Law 151/2020, Consumer Protection Law 181/2018). Provisions that need a lawyer are marked **[Lawyer review]**; the refund tiers are proposed business terms. Supersedes the hide-until-reviewed rule: a published legal page is visible, but stays `noindex` and shows a review notice until "legally reviewed" is ticked per language.
- **Cookie consent** (supersedes the D-062 yes/no banner): necessary (always on), statistics (Google Analytics) and marketing (unused). Accept all, Reject non-essential, Customise; nothing optional loads before a choice; the choice is stored in the browser (`nilevia.consent.v2`, migrates the old key) and can be changed on /legal/cookie-preferences.
- **Facts page** (/facts): 12 sourced facts, a CMS page like About.
- **Website Pages** lists Main, Theme and Legal pages with published languages, legal review state and a preview link.
- **Logos**: header and footer logos (desktop and mobile file, height) are a setting (`brand.logos`) edited as the last two entries of the Homepage Builder; the built-in wordmark is the fallback.
- **Reels** gain `featureOn` (home, about, both, none). Featured reels show in a carousel; a click opens a modal that plays with sound.
- **Footer** shows payment marks only for enabled payment methods (PayPal implies Visa, Mastercard, Amex) and the CYBEROCO credit.
- **Add staff member** creates the invitation directly and shows the one-time link to copy; the person still sets their own password and two-step sign-in. Existing invitations are unchanged.
- **Dashboard search** (Ctrl/⌘K) covers navigation, bookings, customers, tours, destinations, enquiries, tickets, articles and pages, filtered by the viewer's permissions; a Website button opens the site in a new tab.

## D-068 Group price bands and online checkout — Accepted (2026-12-07)
- **Group price bands** (owner, supersedes the D-063 rule that group size never changes the price): optional per-person bands per product (Prices tab). Adults and children count towards the group, infants do not; the band price replaces the adult price, children and infants keep their own prices; a group outside every band pays the normal prices. Overlapping bands are refused. All-year bands are listed on the tour page and in the booking flow, where the total updates live.
- **Online booking**: every priced product books online; without scheduled departures the traveller picks a date. Unpriced products keep the enquiry. A booking with an amount due goes straight to the checkout (pay) page.
- **Checkout**: PayPal offers two options, PayPal account (`landing_page: LOGIN`) and debit/credit card without an account (`landing_page: GUEST_CHECKOUT`, needs "PayPal account optional" on in the PayPal business account). Manual methods show as cards with marks.
- **Bank accounts**: several accounts (bank, holder, number, IBAN, SWIFT, USD/EGP/EUR) in Settings → Payment configuration (`payments.bankAccounts`), all shown at checkout for bank transfer.

## D-069 Dashboard in English or Arabic — Accepted (2026-12-10)

Owner asked for a language button in the dashboard with two languages only: English and Arabic. Supersedes the English-only dashboard of D-033.

- A header button switches the language; the choice is kept in the `dash_lang` cookie for a year.
- Arabic turns the dashboard right-to-left before paint (inline script in the dashboard root layout), then `DashboardTranslator` swaps the English interface texts for Arabic in the browser, including text React renders later (MutationObserver). Texts staff type (tour names, notes, website content) are never translated.
- The dictionary is `src/components/dashboard/i18n/ar.ts` (exact texts plus a few patterns for texts built from parts). It loads only when Arabic is on. A new English interface text shows in English until it is added there.

## D-070 — SEO settings and structured data (2026-12-14)
- Per-page search settings live in the existing `seo_override` table (plus focusKeyword, secondaryKeywords, ogTitle, ogDescription), edited on a separate SEO page so the content editors stay unchanged. Overrides win; empty fields fall back.
- Keyword fields are guidance for writers only; no `meta keywords` tag is output (Google ignores it).
- Product markup only when the page shows a price; AggregateRating only from published reviews. No FAQPage markup added to product pages (the /faq page keeps its own; Google limits FAQ rich results).
- Google "Preferred sources" is now "Favorites" (developers.google.com/search/docs/appearance/favorites): it applies to Top Stories and AI features. We add only the documented deeplink, no badge or claim of ranking benefit.
- Not done in code: page-by-page rewriting of content (first 400 characters, primary/secondary context). That is database content and needs a separate content pass.


## D-071 Auto slugs, AI translation, FAQs (2026-12-14)
- Slugs: the dashboard "Web address" field (SlugField) follows the title while typing until edited by hand; "Build from title" regenerates; live availability check with a free alternative (-2, -3…). Server: `content/slugs.ts` `resolveSlug` (empty → built from title and made unique; typed → validated, refused with a suggestion on clash; emptied field keeps the existing address). Changing the address of a PUBLISHED language writes a 301 (products, articles, legal pages, destinations, guides), no chains.
- Translation: "Translate into All Languages" on products (tours, excursions, Nile cruises: texts, itinerary, extras, photo alt texts), blog articles and pages; FAQs and every other collection fill the form for review before Save. English is the source; results save as DRAFT (a live language stays live after a confirmation). DeepL API (owner choice, free tier) via env `DEEPL_API_KEY` (server only; `:fx` keys use api-free.deepl.com); fields sent as HTML (one <p> per line, b/i/a) so formatting survives; zh → ZH-HANS, pt → PT-PT. Prices, dates, durations, codes and slugs are not sent (slug: existing target slug, else the English slug). Table `translation_sync` stores source/target hashes → per-language state missing / written by hand / translated / outdated / edited after translation; hand-written or edited texts are replaced only after confirmation. Translates into every site language (10 locales, includes the 7 requested).
- FAQs: 10 English FAQs as data SQL (`faqs/nilevia-10-faqs.sql`), translated in the dashboard with the button. FAQPage JSON-LD stays on /faq only, built from the visible items.

## D-072 Quote request page for unpriced tours (2026-12-15)
- Owner: tours/excursions without prices (mostly multi-day) go to a checkout-style page `/[locale]/request/[slug]` (preferred date, flexible, adults/children, contact details, notes) with NO payment methods; `/book/[slug]` redirects there when unpriced, and priced products keep the normal checkout with payment methods. The request reuses the cruise request form (`kind=tour`, no cabin fields) and saves a BOOKING enquiry linked to the product (subject "Quote request: …"); the team (notifications.enquiryEmail) and the traveller get emails. Nile cruises keep their own request form.

## D-073 Speed, bug and security pass (2026-12-22)
- Photos: every page now offers the 480/960/1600 px copies that uploads already create (`src/lib/photo.ts`, `srcset`), instead of the main file (up to 2400 px) everywhere. Names are derived from the main file, so there is no database change and existing uploads work as they are; `/media` answers a missing copy with the main file. next/image is not used for uploads (they are already WebP at fixed sizes, and re-encoding would load the shared server).
- Fonts: only the Latin files are preloaded; the Simplified Chinese stylesheet (about 300 rules) is split off through client component `LocaleFont`, so only Chinese pages load it. It must be imported from a client component, otherwise its CSS joins every page.
- Homepage motion uses CSS and the Web Animations API; the GSAP dependency is removed. Same movement and timing.
- Reads: `readProductCards` selects only card columns; related trips and destination pages ask the database for their own trips instead of loading the whole catalogue.
- Visitor address: X-Forwarded-For can be faked by a visitor, so `TRUSTED_PROXY_HOPS` tells how many of our own proxies append to it. It is optional because the number depends on the hosting; Settings → System health shows the right value. Until it is set the old behaviour stays, and per-email limits and the account lockout still apply.
- Still no strict `script-src` policy (see SECURITY.md §4): prerendered pages and the owner's Tag Manager container both rely on inline and third-party scripts.
- `effect` is overridden to a patched 3.22.x for the Prisma CLI, so `npm audit` reports 0 vulnerabilities without downgrading Prisma.

## D-075 Website Analytics & Content Views (2026-12-22)
The migration file mentions D-073, its first number; applied migrations are never edited.
- Own page-view counter beside Google Analytics, because the owner wants views per tour, excursion, cruise and page inside the dashboard. No new dependency, no outside service.
- Consent: counts only after the "Statistics" choice (same category and stored answer as Google Analytics). The banner now always shows, not only when Google Analytics is on. Figures are therefore lower than real traffic; the dashboard says so and nothing is scaled up.
- Table `page_view`, one row per view. No IP address, user agent, name or email. Visitor and session are keyed hashes of random numbers from the signed HttpOnly cookie `nlv_stats` (path /api/views, 13 months, never extended). A session ends after 30 minutes without a view; days are Cairo days.
- `POST /api/views` trusts only an address and a random view id. Page, content, title, language, device, time and visitor are decided on the server; an address that is not a published public page is ignored (customer area, payment and sign-in pages are never counted). Protection: same-origin check, unique view id (replays do nothing), signed cookie, 5-second repeat rule, 20 views per visitor, page and day, 60 new visitors per address and hour, 120 requests per address and minute, bot filter. Someone with many real addresses could still add views: public counting cannot rule that out.
- `pageKey` is the same for every language, and `product:<id>` for tours, excursions and cruises alike, so moving a tour to another type keeps its history.
- Permission `analytics:view` (Administrator, Marketing Manager and Read-only Staff by default; editable under Roles). `/api/dashboard/website-analytics` (CSV) checks it again on the server.
- Kept 25 months by default (6 or 13 selectable). The existing daily `/api/cron/departures` job deletes older rows, so no new Hostinger cron job is needed.
- Not measured, so not shown: bounce rate, country, age, interests.

## D-076 Search texts composed from live data, page titles in every language (2026-12-22)

- The fixed pages (home, tours, excursions, cruises, destinations, transfers, guides, FAQ, contact…) have their own search title and description in all 10 languages under `seo` in `src/i18n/messages`. They target the phrases travellers search for, based on Google Ads volumes, not on guesses.
- A product or city whose search texts are empty, or only repeat its title and summary, gets a title and description composed from its own data: place, summary, duration, price, call to action. Texts written by an editor, and the per-page search settings (D-070), still win.
- The " · Egypt Nilevia" ending is dropped when it would push a title past about 62 characters. Descriptions are built from whole sentences up to 160 characters.
- List pages 2, 3… have a canonical address of their own; filtered and sorted views point at the plain list.
- The sitemap leaves out pages set to noindex, private booking lookups and languages a page is not written in, and lists `x-default` and product photos.
- Structured data only states what the page shows. No ratings, prices or awards are added that the database does not hold.
- Rejected: separate landing pages per keyword (for example "Hurghada excursions"). The city pages already answer those searches; a second page would compete with them.

## D-077 Standard cancellation terms on every product page (2026-12-22)
- Owner: day trips are free to cancel up to 48 hours before the start; Sataya (EXC-MAR-001), Quad Safari (EXC-HRG-05), Magawish (EXC-HRG-NV39) and Utopia (EXC-HRG-NV40) keep 24 hours. Tours longer than one day follow the 30/15/8-day steps. Source: the approved page `/legal/refunds-and-cancellation`.
- `product_translation.cancellationPolicy` stays the override. When it is empty the page shows `standardCancellationTerms` (texts in `product.cancelTerms` of the message catalogues), chosen by `durationDays > 1`, so new products are covered without extra work. If the legal page changes, change these messages too.

## D-078 Search Console indexing clean-up (2026-12-24)
- One host: requests on the www/no-www twin of `APP_URL` get a 301 in `src/proxy.ts`. Other hosts (Hostinger's internal address, localhost) are untouched.
- A missing `/tours/` or `/excursions/` or `/destinations/` address 301s when its slug still names a live record in any language: same language first, then English, then any. Product type changes did not record a redirect, so this covers old and future moves.
- Private and parameter addresses are kept out of discovery with `rel="nofollow"` links, not robots.txt changes: booking and sign-in stay disallowed, quote-request pages stay noindex.
- Expected to remain in Search Console and not a fault: "Alternate page with proper canonical tag" (filtered, sorted and www views), "Blocked by robots.txt" (booking, sign-in, search), "Excluded by noindex" (quote requests, unreviewed legal pages), "Page with redirect". "Discovered/Crawled – currently not indexed" and "Google chose different canonical" are Google's choice; untranslated copies of a page are often treated as duplicates of the English one.

## D-079 Technical SEO audit fixes (2026-12-25)
- `htmlLimitedBots` is the Next.js default list plus AI search crawlers (`html-limited-bots.mjs`). Rejected: `/.*/`, because matched requests skip the prerendered shell and every visitor would wait longer. Googlebot reads streamed metadata, so it is not listed.
- Unfiltered `?page=N` past the end of a list is a 404, checked in `src/proxy.ts` like missing detail pages (D-035). Filtered views are left alone: their canonical is the plain list.
- Article `dateModified` is `article.updatedAt`, the same date as the sitemap's `lastmod`.

## D-080 Search Console "why pages aren't indexed" (2026-12-25)
- Menu items with no entry in a language fall back to the site's own page name from the message catalogues (`MENU_LABELS` in `queries.ts`). This is a name we already translate, not an English fallback, so D-007 holds. A draft label still hides the item, and a dashboard page is linked only in the languages it is published in.
- Related trips are the next three of the same city and type in id order, wrapping round (`following`), so every trip gets the same number of internal links.
- `REPLACED_PRODUCTS` in `exists.ts` maps removed trips to a near-identical live one. Removed trips with no equivalent stay 404 on purpose: a redirect to an unrelated page is a soft 404. The Redirect Manager is checked first and can override the map.
- Not faults, so nothing to validate in Search Console: "Alternate page with proper canonical tag", "Blocked by robots.txt" and "Excluded by noindex" for booking and quote-request pages.

## D-081 Open review form (2026-12-28)
- Owner: any customer can submit a review on `/leave-a-review` with name, email, message and tour name. This replaces the rule that reviews come only from completed bookings; the customer-area form stays and still links the review to its booking.
- Every review waits for staff approval. Open reviews show "No booking linked" and the email address in the dashboard; the website never shows the email.
- The website does not call reviews "verified", because an open review is not tied to a booking. The visitor confirms having taken the trip.
- Protection: honeypot, 5 reviews per hour per address and per email, server-side checks, and only published trips can be chosen.

## D-082 Lighter photos and videos (2026-12-28)
- **Video covers.** The server has no video decoder and we add none. A staff browser takes the first frame (`VideoCovers.tsx`), sends it to `/api/media/cover`, and it is stored beside the video as `<name>.webp`. No migration: the address follows from the video's. A cover is written once, because it is cached for a year. A video without one falls back to its first frame, loaded only when nearly in view.
- **Photo copies on request.** `readPhoto` makes a missing copy from the main file and keeps it, for the fixed widths in `lib/photo.ts` only, so a new width needs no batch job and strangers cannot fill the disk.
- **768 px copy.** Phones asked for 960 px; 768 px is still about twice the screen width and has a third fewer pixels.
- **Preload.** `preloadPhoto` announces the main photo ahead of the streamed page. Its `sizes` must match the `<img>`, or the photo loads twice.
- Video files stay out of the CDN cache (iPhone playback, see the media route).

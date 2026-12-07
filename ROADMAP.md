# Roadmap — Egypt Nilevia

Every phase ends with a checkpoint report (format in the master brief, Part 22) and **stops for owner approval**. A phase is complete only when its exit criteria are verified by tests or recorded manual checks.

## Phase order (D-014 — approved by owner 2026-12-01)

The brief's order builds the public website (Phase 2) before the database (Phase 3), but also requires every website section to come from the database with no placeholder content. Building the data foundation first avoids rebuilding pages twice. Translation, media and SEO **data models and routing** are built in from the start; their management UIs keep their original phases.

| # | Phase | Brief's # | Depends on |
|---|---|---|---|
| 0 | Discovery & Architecture | 0 | — |
| 1 | Brand Foundation & Design System (+ project scaffold, i18n routing, CI) | 1 | Logo files (Q1) |
| 2 | Database & Authentication | 3 | 1 |
| 3 | Public Website (on real data) + catalogue content import | 2 | 2; content rights (Q2) for import |
| 4 | Booking & Availability Engine | 5 | 2, 3 |
| 5 | Customer Portal | 4 | 2, 4 (bookings must exist to show them) |
| 6 | Administration Dashboard | 6 | 2–5 |
| 7 | CMS & Media Management | 7 | 6 (media core is pulled forward into 6 where tour editing needs uploads) |
| 8 | Multilingual System (translation management UI, completeness, full RTL QA) | 8 | 3, 7 |
| 9 | Payments & Finance | 9 | 4, 6; Q3, Q5, Q12 |
| 10 | SEO, PWA & Security hardening | 10 | all |
| 11 | Final QA & Deployment | 11 | all; Q9 |

If the owner prefers the original order, phases 2 and 3 swap back and the public pages in Phase 2 are built against seeded fixture data in a local database, which is the closest option to "no hardcoded content".

---

## Phase 0 — Discovery & Architecture ✅
- [x] Repository audit (empty repository)
- [x] Logo asset check (missing — Q1)
- [x] Reference site structure review (robots-respecting, no content copied)
- [x] Requirements analysis, missing requirements (`PROJECT_STATE.md` §3)
- [x] Technology selection (`DECISIONS.md`)
- [x] Architecture, routes (`ARCHITECTURE.md`)
- [x] Database architecture (`DATABASE_SCHEMA.md`)
- [x] Design system plan (`DESIGN_SYSTEM.md`), security plan (`SECURITY.md`), deployment plan (`DEPLOYMENT.md`)
- [x] Repository hygiene files (`.gitignore`, `.editorconfig`, `.env.example`, `README.md`)
**Exit:** documents reviewed and approved by owner.

## Phase 1 — Brand Foundation & Design System ✅ (approved)
- [x] Next.js 16.4 scaffold (strict TS, Tailwind 4, ESLint, Prettier), versions verified by build (D-002)
- [x] Folder structure and import-boundary lint rule (`ARCHITECTURE.md` §2–3)
- [x] 7 locales with `/{locale}` routing (`proxy.ts`), `lang`/`dir` handling, typed UI catalogs with completeness test (D-024)
- [x] Logo integration from the supplied JPEG: transparent full/reversed/mono lockups, mark, wordmark, favicons, PWA icon set (`brand/README.md`). Vector original still requested.
- [x] Fonts via `next/font`: Cormorant Garamond (display), Inter (UI), Cinzel (caps labels), Cairo (Arabic); Chinese system stack
- [x] Design tokens (colour sampled from logo, type scale, spacing, radius, motion) in `src/app/globals.css`
- [x] Component library (`src/components/ui/`): Button/ButtonLink, TextField, Select, ComboBox, Checkbox(Group), RadioGroup, Switch, DatePicker, NumberField, Modal, Drawer, ConfirmDialog (typed confirmation), Menu, Tooltip, Toast, Alert, Tabs, Breadcrumbs, Pagination, Stepper, StatusPill, Badge, EmptyState, ErrorState, Skeleton, DataTable, FileDropZone, Price
- [x] Header (desktop + mobile drawer, sticky/overlay, language and currency selectors), Footer, customer and dashboard shells (dashboard nav filtered by permission)
- [x] Design-system preview route (D-026)
- [x] Tests: 22 unit tests; 31 Playwright tests (axe WCAG 2.2 AA on 7 pages × desktop/mobile, locale routing, RTL, 404, header behaviour)
- [x] CI workflow (`.github/workflows/ci.yml`)
- [ ] ImageSelector — moved to Phase 6–7, because it needs the media library to select from (no non-functional shell)
**Exit:** met — see the Phase 1 report in `CHANGELOG.md`.
Note: header/footer link sets are rendered from a typed config in this phase and switched to `NavigationMenu` records in Phase 3. Routes the links point to (tours, about, …) return the branded 404 until they are built in Phase 3.

## Phase 2 — Database & Authentication ✅ (awaiting approval)
- [x] Prisma 7 schema + migration for the full model (about 70 tables) on **MySQL** (D-027)
- [x] CHECK constraints and FULLTEXT indexes in the migration
- [x] Idempotent seed: 7 locales, USD, 12 roles with permissions, 8 destinations and 4 original categories in 7 languages, 4 article categories, 5 menus, 5 payment methods (disabled), company settings
- [x] Customer accounts: register, email verification, sign-in, sign-out, password reset, signed-in devices with revoke (7 languages)
- [x] Staff: invitation flow, first Super Administrator script, mandatory TOTP 2FA with backup codes, 12-hour sessions, suspension/reactivation, role assignment
- [x] RBAC: permission catalogue, `authorize()`, escalation guard, last-Super-Administrator guard, audit log
- [x] Dashboard pages: overview, staff members, invitations, login history, activity log (only built pages appear in the sidebar)
- [x] Rate limits, account lockout, login history
- [x] SMTP email outbox + cron retry endpoint (D-029), branded verification/reset/invitation emails
- [x] USD-only prices; currency switcher removed (D-028)
- [x] Docker Compose (MariaDB, Mailpit); CI runs integration and E2E tests against MariaDB
- ⏸ Customer data isolation tests move to Phase 5 (no customer-owned records such as bookings exist yet); MinIO moves to Phase 7 (media)
**Exit:** met — integration tests for auth, 2FA, RBAC denials, escalation, session revocation, lockout and rate limits; migrations apply from zero on every integration run.

## Phase 3 — Public Website ✅ (awaiting approval)
- [x] Request-time cached public read models, no database needed at build (D-034); visibility per language with no English fallback (D-007)
- [x] Header and footer menus from `NavigationMenu`; footer contact details and social links from company settings (shown only when filled in)
- [x] Homepage from `HomepageSection` (seeded, 7 languages): hero with search and poster-first video, intro, featured tours and excursions, destinations, experiences, reviews (approved only), tailor-made call to action, travel guide, newsletter. "Why choose us" seeded disabled (needs owner facts); reels wait for media (Phase 7)
- [x] Tours and excursions catalogues: keyword, destination, experience, duration, price, sort, pagination (server-rendered GET forms, work without JavaScript). Availability-date filter moves to Phase 4 with availability
- [x] Product detail pages: facts, gallery, overview, itinerary, included/excluded, good to know, pickup, FAQ, reviews, related, enquiry and save, TouristTrip and Breadcrumb JSON-LD
- [x] Destinations list and detail with original copy in 7 languages (D-038)
- [x] Contact form and 5-step tailor-made form → `Enquiry`; acknowledgement email in the visitor's language; optional staff notice
- [x] Travel guide list (theme filter, pagination) and article pages; four theme pages; about; how to pay (enabled methods only); FAQ (FAQPage JSON-LD); search; saved experiences; track booking (reference + email, rate limited); leave a review (explains verified reviews)
- [x] Legal pages wait for a recorded legal review (D-037)
- [x] Newsletter double opt-in with button-press confirmation and unsubscribe (D-039)
- [x] Metadata, canonical and hreflang per page, `sitemap.xml` with language alternates, `robots.txt`, breadcrumbs, real 404 status for unknown addresses (D-035)
- [x] Dashboard: customer enquiries inbox (list, detail, status, internal notes, audited)
- ⏸ 3b Content import: not needed — the owner chose original content (D-032); products are entered from owner facts in the dashboard (Phase 7)
- ⏸ Lighthouse budgets: measured in Phase 10 once real photos exist (no images yet)
**Exit:** met — every built route answers in all 7 languages, forms persist to the database, unknown records return 404; 35 unit, 42 integration and 120 end-to-end tests (axe WCAG 2.2 AA on 21 new pages) pass.

## Phase 4 — Booking & Availability Engine
- Availability rules, departure generation job, overrides, blackout dates, cut-offs
- Pricing engine: pax types, seasonal tiers, group/private pricing, options, taxes/fees, coupons — server-side only
- Booking flow (12 steps from the brief) for INSTANT and ON_REQUEST modes, guest and logged-in
- Booking references, snapshots, holds with expiry, status machine with allowed transitions
- Booking events/history, emails (received, confirmed, cancelled)
- Track Booking (reference + email, rate-limited)
**Exit:** concurrency test — N parallel bookings for the last seats never exceed capacity; pricing unit tests; status transition tests.

**Status: built, awaiting approval (2026-12-01).**
- [x] Availability rules (weekly, date range, specific dates), daily departure job that keeps staff overrides, blackout dates, cut-offs, min/max travellers
- [x] Pricing engine on the server: traveller types, seasonal and group tiers, private price, options, pickup fees, taxes (inclusive and added), coupons, deposit
- [x] Booking flow in 5 screens covering the brief's 12 steps, instant and on request, guest and signed-in, in 7 languages
- [x] References, snapshots, holds with expiry, status machine, automatic payment-deadline and trip-day jobs (D-040 – D-042)
- [x] Booking history, emails in 7 languages, staff notice; dashboard bookings list and detail with confirm, cancel and notes
- [x] Track Booking finds online bookings
- ⏸ Entering products, prices and availability: the product editor is Phase 6. Online payment: Phase 9 (D-041)
**Exit:** met — 12 parallel bookings for 3 places: exactly 3 succeed; 22 pricing/availability/status unit tests; 16 booking integration tests; booking E2E with axe in English and Arabic. Totals: unit 57, integration 58, E2E 128 passed.

## Phase 5 — Customer Portal ✅ (approved, PR #6)
Dashboard, profile, bookings list/detail, payments, favourites, reviews (completed bookings only), notifications, support tickets, language/currency preferences, security (sessions, password, 2FA optional).
- [x] Account overview, bookings (upcoming and past), booking detail with price lines, payments and history, printable summary
- [x] Payments page (balances and recorded payments), saved experiences linked from the account
- [x] Reviews for completed bookings only, one per booking, moderated before publishing
- [x] Notifications for booking changes, support replies and reviews; support requests with replies; staff Customer Support inbox (D-044)
- [x] Profile (name, phone, country, language), USD fixed (Q3), data export (JSON) and deletion request
- [x] Security: password change, optional two-step sign-in with backup codes, signed-in devices; second step at sign-in
- [x] Guest bookings join the account with the same confirmed email (D-043)
- ⏸ Online payment and PDF receipts/invoices: Phase 9 (Q5, Q6)
**Exit:** met — E2E customer journey (sign-up → booking → detail → support request and reply → notifications → profile → data download → security) with axe; another customer's booking answers 404 (E2E and integration); 12 portal integration tests. Totals: unit 57, integration 70, E2E 130 passed.

## Phase 6 — Administration Dashboard ✅ (awaiting approval)
- [x] Overview figures from real queries with a date filter; each section shown only with its permission (money only with `report:view`)
- [x] Bookings: list with filters (search, dates, status, product, departure, source, assigned), detail edits (contact, pickup, travellers, notes), assign, confirm, cancel, notes, new booking from the dashboard, upcoming departures, CSV export, printable voucher (D-046, D-047)
- [x] Tours & excursions editor: texts per language, settings, photos, prices, itinerary, extras, pickup points, schedules, departures and closed dates; publish rules (D-048); global closed dates
- [x] Destinations, categories, customers (accounts and guest bookers, staff notes), reviews moderation, enquiries with assignment and conversion to a booking
- [x] Roles: create, rename, edit permissions, delete custom roles; staff, invitations, activity and sign-ins (Phase 2)
- [x] Reports grouped by product, month, day, source, language, country or status, with CSV; settings (D-049)
- [x] Image upload and library pulled forward from Phase 7 (D-045)
- ⏸ Calendar view, refunds and payments: Phase 9. Homepage builder, crops and Trash: Phase 7. In-dashboard notification centre: Phase 7.
**Exit:** met — every module tested at the service level with an allowed role and a denied role (15 new integration tests); E2E: a new super admin creates, photographs, prices, schedules and publishes an excursion, sees it on the website, and every Phase 6 page passes axe. Totals: unit 62, integration 85, E2E 130 passed.

Scope: Overview metrics from real queries with date filters; bookings (list, filters, detail, edit permitted fields, confirm, cancel, assign, notes, export, print); tours/excursions editor incl. availability and pricing; destinations; customers; enquiries inbox with assignment and conversion to booking; staff, roles, permissions, invitations, activity and login history; reports with CSV export; settings. Core media upload/selection pulled forward for product editing.
**Exit:** each module tested with an allowed role and a denied role at the server-action level.

## Phase 7 — CMS & Media Management ✅ (awaiting approval)
Homepage builder (ordering, featured selections), pages, navigation menus, blog with Tiptap (drafts, preview, schedule), categories/tags/authors, testimonials, FAQs, reels, banners, social links, contact info, legal pages; media library (folders, tags, search, bulk upload), image editor (crop presets, focal point, rotate, alt/caption/SEO filename), variants, usage tracking, safe delete + Trash, video library; content quality report.
**Exit:** owner can change every homepage image, product cover, and publish an article with no code change (E2E).

## Phase 8 — Multilingual System ✅ (awaiting approval)
Translation management module (source/target compare, status workflow, missing-translation filters), completeness dashboards, localized email templates, full RTL review of public + customer + dashboard, Chinese typography review, UI-string override evaluation.
**Exit:** E2E in all 7 locales; missing translations flagged and never presented as complete.

## Phase 9 — Payments & Finance ✅ (awaiting approval)
- [x] PayPal Orders v2 with server capture, verified idempotent webhooks and refunds (D-053)
- [x] Pay page and printable receipt in 7 languages; manual methods with private receipts, approve and reject (D-054, D-056)
- [x] Deposits and balances; ledger-derived payment status; automatic confirmation when paid (D-055)
- [x] Dashboard: overview, verification, outstanding, refunds, revenue with CSV, payments on each booking, payment settings
- ⏸ Live PayPal keys, bank, InstaPay and Vodafone Cash details (Q12) and tax invoices (Q6) need the owner
**Exit:** met — PayPal capture, webhook (including repeats) and refund integration tests against a fake PayPal API; manual approve and reject flows; 4 ledger unit tests. Totals: unit 66, integration 98, E2E 244 passed.

PayPal (sandbox → live), manual methods with proof upload and verification, deposits/balances, refunds, reconciliation views, receipts/invoices (PDF), finance reports and exports.
**Exit:** PayPal sandbox capture + webhook + refund tests; manual approve/reject flows; ledger-derived payment status tests.

## Dashboard redesign (owner brief 2026-12-02, D-059)
R1 audit ✅ · R2 design system, sidebar, header, shared page parts ✅ · R3 Overview, reports, analytics ✅ · R4 bookings, tours, availability, destinations ✅ · R5 customers, enquiries, support ✅ · R6 content and media ✅ · R7 payments, finance, marketing ✅ · R8 staff, permissions, settings ✅ · R9 responsive and tests ✅ · R10 full audit ✅ (DASHBOARD_AUDIT.md).
Not yet built (tracked here, never shown as fake controls): global search, notification centre, dashboard language selector, account settings page, Seasonal Pricing (price tiers with dates already exist per product), automatic Discounts, sending newsletters (export to an email service for now), Image Optimization presets and AVIF, replacing a media file, SMTP editing in the dashboard (set in hosting environment), SEO and Security settings, column visibility and page-size controls on tables.

## Phase 10 — SEO, PWA & Security
SEO dashboard (page/product/destination/blog SEO, redirects, broken links, image SEO, sitemap, robots, structured data validation); performance pass; dashboard PWA (manifest, icons, Serwist SW, install button with capability detection, update prompt, offline page); security review (headers/CSP, upload hardening, dependency audit, rate limits, secrets), backups + restore drill, error monitoring, security dashboard.
**Exit:** Lighthouse/PWA installability checks, CSP without `unsafe-inline` for scripts, restore drill documented.

**Status: built 2026-12-07 (D-066), awaiting approval.**
- [x] Dashboard-only PWA: manifest, icons, service worker (offline page, no data caching), Install app with capability detection (iPhone instructions), update prompt; profile menu with My account, View website, Install app, Sign out
- [x] My account page for staff (details, two-step status, password change)
- [x] SEO overview (missing descriptions, long titles, photos without alt text, sitemap and robots links) and Redirect Manager (applied to old addresses)
- [x] Security headers (HSTS on https, nosniff, referrer, frame, permissions, CSP base directives); dependency audit recorded
- [x] Database backup script for Hostinger cron, restore steps and a recorded restore drill
- [ ] Nonce-based script CSP: not enabled, conflicts with prerendered pages (SECURITY.md §4)
- [ ] Broken-link checker, error monitoring service (needs an account and key), security dashboard: later

## Phase 11 — Final QA & Deployment
Full regression (unit, integration, E2E), mobile and cross-browser matrix (Chrome, Safari iOS, Firefox, Edge, Samsung Internet), accessibility audit (WCAG 2.2 AA), load test of booking endpoints, production configuration, go-live checklist, release report.

**Status: started 2026-12-07.** Automated regression and WCAG 2.2 AA checks run on every pull request; `GO_LIVE.md` holds the go-live checklist and release report. Waiting on the owner for the real domain, live PayPal keys, mailbox, legal texts and company details before launch.

---

## Out of scope for v1 (documented, can be scheduled later)
Partner/operator portal (Q13), automated InstaPay/Vodafone Cash APIs (none authorized), server-side video transcoding, external search engine, native mobile apps, offline write queue in the PWA, multi-currency settlement beyond the configured base currencies.

## Luxury redesign (D-064) — delivered 2026-12-07, awaiting approval
- [x] Palette and fonts, header and Tours mega menu, homepage, footer
- [x] City Travel Guides (public and dashboard), Tour Calendar, Blog at /blog
- [x] Category covers and descriptions, featured destinations
- [ ] Booking page date preselection from the calendar (later)

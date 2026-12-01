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

## Phase 3 — Public Website
- Homepage: all 13 sections rendered from `HomepageSection` (seeded), cinematic hero with poster-first video loading
- Tours / Excursions catalogue: search, filters (destination, category, duration, price, availability), sort, pagination, grid/list
- Product detail pages (gallery, itinerary, inclusions, pickup, FAQ, related, structured data)
- Destinations list + detail (8 destinations, extensible)
- Tailor-made 5-step enquiry → `Enquiry` (never a booking)
- Travel guide: categories, article list, article detail, theme pages (Heritage, The Nile, Deserts, Red Sea)
- About, Contact (→ `Enquiry`), FAQ, How to Pay, Search, Track Booking (stub states documented until Phase 4), Saved, Leave a Review (token-gated, live in Phase 5)
- Legal pages (draft until owner/legal approval)
- Newsletter double opt-in + unsubscribe
- Metadata, canonical, hreflang, sitemap, robots, breadcrumbs, Organization/Product/Article/Breadcrumb JSON-LD
- **3b Content import:** importer + provenance for the excursion catalogue from an authorized export (Q2); all imported records `DRAFT` + `needsReview`
**Exit:** every public route returns 200 in all published locales, Lighthouse mobile budgets met on home/catalogue/detail, forms persist and appear in DB, no hardcoded content outside message catalogs.

## Phase 4 — Booking & Availability Engine
- Availability rules, departure generation job, overrides, blackout dates, cut-offs
- Pricing engine: pax types, seasonal tiers, group/private pricing, options, taxes/fees, coupons — server-side only
- Booking flow (12 steps from the brief) for INSTANT and ON_REQUEST modes, guest and logged-in
- Booking references, snapshots, holds with expiry, status machine with allowed transitions
- Booking events/history, emails (received, confirmed, cancelled)
- Track Booking (reference + email, rate-limited)
**Exit:** concurrency test — N parallel bookings for the last seats never exceed capacity; pricing unit tests; status transition tests.

## Phase 5 — Customer Portal
Dashboard, profile, bookings list/detail, payments, favourites, reviews (completed bookings only), notifications, support tickets, language/currency preferences, security (sessions, password, 2FA optional).
**Exit:** E2E customer journeys; cross-customer access tests return 404.

## Phase 6 — Administration Dashboard
Overview metrics from real queries with date filters; bookings (list, filters, detail, edit permitted fields, confirm, cancel, assign, notes, export, print); tours/excursions editor incl. availability and pricing; destinations; customers; enquiries inbox with assignment and conversion to booking; staff, roles, permissions, invitations, activity and login history; reports with CSV export; settings. Core media upload/selection pulled forward for product editing.
**Exit:** each module tested with an allowed role and a denied role at the server-action level.

## Phase 7 — CMS & Media Management
Homepage builder (ordering, featured selections), pages, navigation menus, blog with Tiptap (drafts, preview, schedule), categories/tags/authors, testimonials, FAQs, reels, banners, social links, contact info, legal pages; media library (folders, tags, search, bulk upload), image editor (crop presets, focal point, rotate, alt/caption/SEO filename), variants, usage tracking, safe delete + Trash, video library; content quality report.
**Exit:** owner can change every homepage image, product cover, and publish an article with no code change (E2E).

## Phase 8 — Multilingual System
Translation management module (source/target compare, status workflow, missing-translation filters), completeness dashboards, localized email templates, full RTL review of public + customer + dashboard, Chinese typography review, UI-string override evaluation.
**Exit:** E2E in all 7 locales; missing translations flagged and never presented as complete.

## Phase 9 — Payments & Finance
PayPal (sandbox → live), manual methods with proof upload and verification, deposits/balances, refunds, reconciliation views, receipts/invoices (PDF), finance reports and exports.
**Exit:** PayPal sandbox capture + webhook + refund tests; manual approve/reject flows; ledger-derived payment status tests.

## Phase 10 — SEO, PWA & Security
SEO dashboard (page/product/destination/blog SEO, redirects, broken links, image SEO, sitemap, robots, structured data validation); performance pass; dashboard PWA (manifest, icons, Serwist SW, install button with capability detection, update prompt, offline page); security review (headers/CSP, upload hardening, dependency audit, rate limits, secrets), backups + restore drill, error monitoring, security dashboard.
**Exit:** Lighthouse/PWA installability checks, CSP without `unsafe-inline` for scripts, restore drill documented.

## Phase 11 — Final QA & Deployment
Full regression (unit, integration, E2E), mobile and cross-browser matrix (Chrome, Safari iOS, Firefox, Edge, Samsung Internet), accessibility audit (WCAG 2.2 AA), load test of booking endpoints, production configuration, go-live checklist, release report.

---

## Out of scope for v1 (documented, can be scheduled later)
Partner/operator portal (Q13), automated InstaPay/Vodafone Cash APIs (none authorized), server-side video transcoding, external search engine, native mobile apps, offline write queue in the PWA, multi-currency settlement beyond the configured base currencies.

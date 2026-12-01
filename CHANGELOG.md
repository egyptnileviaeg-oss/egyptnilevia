# Changelog

All notable changes to this project are documented here. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/) once the application is released.

## [Unreleased]

### Added — Hostinger staging (2026-12-01)
- `npm run build:hostinger`: database migrations, seed, first-admin invitation (`BOOTSTRAP_SUPER_ADMIN_EMAIL`) and the build in one command, for hosts without a shell (D-050).
- `SITE_NOINDEX=true` hides a staging site from search engines.

### Changed — Hostinger staging
- `next.config.ts` became `next.config.mjs`, and the WebAssembly compiler is installed, so builds work on Hostinger's older Linux (glibc 2.28).
- Production builds use webpack (`next build --webpack`); Tailwind CSS runs through PostCSS.

### Fixed — Hostinger staging
- Public pages failed with "Illegal mix of collations" on Hostinger's MariaDB 11.8. Every database connection now sets its collation to the tables' `utf8mb4_unicode_ci`.
- Accepting a staff invitation failed with "No auth context found" when the breached-password check was on (the default in production). The account password is now hashed with Better Auth's hasher directly.

### Added — Phase 6: Administration Dashboard (2026-12-01)
- Overview with figures from the database and a date filter; sections follow the staff member's permissions.
- Bookings: filters, edit contact, pickup and travellers, assign, new booking from the dashboard (also from an enquiry), upcoming departures, CSV export (`/api/dashboard/bookings/export`) and a printable voucher.
- Tours & excursions editor: texts in 7 languages, settings, photos, prices, itinerary, extras, pickup points, schedules, departures, closed dates and publishing; global closed dates.
- Image upload (`/api/media/upload`) and library with alt text in 7 languages; images served from `/media/…` (D-045).
- Destinations, categories, customers with staff notes, guest bookers, review moderation with customer notifications, enquiry assignment and conversion.
- Roles: create, rename, delete custom roles and edit permissions.
- Reports with CSV (`/api/dashboard/reports`) and Settings → General (D-049).
- Tests: 15 integration tests with allowed and denied roles for every module; E2E product creation to publication with axe on every Phase 6 page.

### Fixed — Phase 6
- Pickup points added in the same save were removed again.
- Web addresses built from Arabic or Russian titles lost letters (ء, й).

### Added — Phase 5: Customer Portal (2026-12-01)
- Customer account (`/{locale}/customer/…`) in 7 languages: overview, my bookings, booking detail with price lines, payments and history, printable summary, payments, reviews, support, notifications, profile and security.
- Guest bookings made with the same confirmed email join the account (D-043).
- Support requests (general, booking question, cancellation request, account deletion) with replies; staff Customer Support inbox in the dashboard with replies, status and search; customers get an account notification and an email in their language (D-044).
- Reviews for completed bookings, one per booking, waiting for moderation.
- Notifications for booking emails, support replies and received reviews, with unread count in the account menu.
- Profile with phone, country and language; data export as a JSON download (`/api/account/export`); deletion request.
- Security: password change (signs out other devices), optional two-step sign-in with backup codes, second step at sign-in (`/{locale}/login/verify`).
- Real 404 for a booking or support request that is not the signed-in customer's own (checked in `proxy.ts` before rendering).
- Tests: 12 portal integration tests (ownership, claiming, notifications, support flow and permissions, reviews, profile, export, proxy check) and an E2E customer journey with axe.

### Changed — Phase 5
- After email confirmation and sign-in, customers land on the account overview instead of the settings page; the settings page is now Security.
- Money in the account is always shown with two decimals.

### Added — Phase 4: Booking & Availability Engine (2026-12-01)
- Availability: weekly, date-range and specific-date rules with start times and capacity; a daily job creates departures 400 days ahead and keeps staff overrides; blackout dates; cut-off hours; public availability API for the calendar.
- Pricing on the server only: adult, child and infant prices, seasonal and group tiers, private prices, extras, pickup fees, taxes, coupons and deposit.
- Booking pages (`/{locale}/book/{product}`) in 7 languages: date, travellers, extras, traveller details and pickup, coupon, payment method and review; booking reference and confirmation page; product pages show Book now or Request to book when a product can be booked.
- Booking engine: no overbooking under concurrent requests (tested), held places with expiry, status rules, booking history, emails to the customer in their language and a notice to staff; automatic jobs for request holds, unpaid bookings and trip days (`/api/cron/bookings`, `/api/cron/departures`).
- Dashboard: All Bookings list with search and status tabs; booking detail with price lines, travellers, history, notes, confirm and cancel (permission-checked and audited).
- Tests: pricing, time and status unit tests; booking integration tests including 12 parallel bookings for 3 places; E2E booking journeys with axe in English and Arabic; staff confirms a request.

### Changed — Phase 4
- The header over the homepage hero has a soft dark scrim so its light text stays readable over any photograph.

### Added — Phase 3: Public Website (2026-12-01)
- Public pages on database records in 7 languages: homepage (11 configurable sections), tours and excursions catalogues with filters, sorting and pagination, product detail, destinations and destination detail, travel guide with categories and article pages, four theme pages, about, how to pay, FAQ, contact, tailor-made request, legal pages, leave a review, search, saved items, track booking, newsletter confirm and unsubscribe.
- Original Egypt Nilevia seed copy for the homepage, 8 destinations, about, how to pay and theme pages in all 7 languages (written once; staff edits are kept, D-038).
- Forms: contact, tailor-made (3 steps) and newsletter double opt-in, with validation, honeypot and rate limits; staff notification emails; enquiries stored for the dashboard.
- Dashboard: Customer Enquiries inbox with status filter, detail view, status changes and internal notes (permission-checked and audited).
- SEO: per-page metadata with hreflang alternates, JSON-LD (Organization, TouristTrip, Article, FAQPage, BreadcrumbList), `sitemap.xml`, `robots.txt`, real 404 status for unknown records (D-035).
- Accent-insensitive search across products, destinations and articles.
- Tests: unit (catalogue, search, rich text), integration (seed, visibility, forms, newsletter, tracking, enquiries RBAC) and E2E with axe on 21 public pages.

### Changed — Phase 3
- Public data is cached per request window with a `public-content` tag (D-034).
- No cookie banner while the site sets only essential cookies (D-036).

### Added — Phase 2: Database and Authentication (2026-12-01)
- MySQL database (Prisma 7, MariaDB driver) for Hostinger Cloud (D-027): full schema of about 70 tables, one migration with CHECK constraints and FULLTEXT indexes, idempotent seed (locales, USD, 12 roles, 8 destinations and 4 original categories in 7 languages, menus, disabled payment methods).
- Customer accounts in 7 languages: register, email verification, sign-in, sign-out, password reset, account settings with signed-in devices and revoke.
- Staff access: invitation-only accounts, `npm run staff:create-super-admin`, mandatory TOTP two-factor with backup codes, 12-hour sessions, suspension, role assignment with escalation and last-Super-Administrator guards, audit log, login history.
- Dashboard pages: overview, staff members, invitations, login history, activity log. The sidebar lists only pages that exist.
- Security: rate limits per IP and email, account lockout, breached-password check, fixed session lifetimes (D-031), no account enumeration.
- Email: branded verification, reset and invitation emails; outbox table with cron retry endpoint `/api/cron/email` (D-029).
- Docker Compose (MariaDB 11.4, Mailpit); CI runs integration and E2E tests against MariaDB.
- Tests: integration suite (auth, 2FA, RBAC, rate limits, constraints) and E2E for customer sign-up/verification and full staff onboarding.

### Changed — Phase 2
- Prices are US dollars only; the header currency switcher and estimate labels were removed (D-028).
- Built-in translations are final (D-030, supersedes D-025).

### Added — Phase 1: Brand Foundation and Design System (2026-12-01)
- Next.js 16.4 app (strict TypeScript 5.9, Tailwind CSS 4.3, React 19.3), Prettier, import-boundary lint rule, CI workflow.
- Locale routing for en, ar, ru, it, de, zh, es via `proxy.ts` (cookie → Accept-Language → English), `lang`/`dir` per locale, `zh-Hans` tag, hreflang alternates on the homepage.
- Typed UI string catalogs for 7 locales .
- Logo variants, favicons and PWA icons generated from the supplied logo (`brand/`).
- Design tokens, fonts (Cormorant Garamond, Inter, Cinzel, Cairo) and a 30-component accessible UI library on React Aria Components.
- Site header (sticky/overlay, desktop nav, mobile drawer, language and currency preferences), footer, localized branded 404, homepage brand hero, customer-portal and dashboard shells, permission-filtered dashboard navigation registry.
- Design-system preview at `/{locale}/design-system` (non-production only).
- Tests: 22 unit tests, 31 Playwright tests incl. axe WCAG 2.2 AA checks in English, Arabic, Chinese and Russian on desktop and mobile.

### Added — Phase 0: Discovery and Architecture (2026-12-01)
- Repository audit: repository was empty; logo asset not present.
- Structure-only review of the reference site (robots.txt respected, no content copied).
- Project documents: `PROJECT_STATE.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `DATABASE_SCHEMA.md`, `FEATURES.md`, `DESIGN_SYSTEM.md`, `SECURITY.md`, `DEPLOYMENT.md`, `SETUP.md`, `CHANGELOG.md`.
- Repository hygiene: `README.md`, `.gitignore`, `.editorconfig`, `.env.example`.
- Proposed phase reorder (database and auth before public website), approved by owner on 2026-12-01 (D-014).

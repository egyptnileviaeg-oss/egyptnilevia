# Changelog

## 2026-12-28 (D-082)
- Video carousels show a small cover picture instead of loading part of every video. On the live homepage that was 1.6 MB on phones and 2.3 MB on computers. Videos load when a visitor opens them.
- Covers are made automatically: for new videos at upload, and for older ones the next time staff open the dashboard.
- Photos have an extra 768 px size for phones. It is made from the stored photo the first time it is asked for.
- The main photo of each page starts loading earlier, trip pages no longer load their first photo twice on computers, and the footer logo is a smaller file on phones.

## 2026-12-28 (D-081)
- "Leave a review" is open to everyone: name, email, trip, stars and text, in all 10 languages. Reviews wait for approval under Dashboard → Tour Reviews before they are published. The email address is shown only to staff.
- Migration `open_reviews`: `review.bookingId` is optional; new `review.email` and `review.consentAt`.

## 2026-12-25 (D-080)
- The French, Portuguese and Turkish footers show the company, support and legal links again. Their menu items had no label in those languages, so the links were left out.
- "Related" trips and articles rotate, so every trip is suggested by others in its city. Before, every page suggested the same first three.
- Transfer pages that are not written in a language 301 to the English page instead of answering 404.
- Four removed excursions 301 to the trip that replaced them.
- Cookie preferences is no longer in the sitemap.

## 2026-12-25 (D-079)
- AI search crawlers (ChatGPT, Claude, Perplexity) get titles, canonicals and language tags in the page `<head>`, like Bing already did. Nothing changes for visitors.
- Premium Transfers is linked from the footer on every page; before, crawlers found no link to it outside its own section.
- Blog articles state when they were last changed in their structured data.
- Page numbers past the end of the tours, excursions, cruises and blog lists answer 404 instead of repeating the last page.

## 2026-12-24 (D-078)
- Search Console clean-up. www addresses 301 to the main host in `APP_URL`, keeping the path and query.
- Old tour and excursion addresses that answered 404 (a product moved between tour and excursion, its address changed, or it is not written in that language) now 301 to the product's live page; the same for city pages.
- Links to booking, quote-request, sign-in, contact-with-product and tour-calendar month/day/type addresses carry `rel="nofollow"`, so Google stops discovering hundreds of private or duplicate addresses.
- The homepage no longer declares a SearchAction (Google retired the sitelinks search box; its `/search?q={search_term_string}` address only showed up as blocked).

## 2026-12-22 (D-077)
- Every tour, excursion and cruise page shows a cancellation policy in all 10 languages: its own terms, or the standard ones (48 hours for day trips, 30/15/8 days for longer tours), with a link to the full policy. "Good to know" and "Cancellation policy" are in the page's section menu.
- Data SQL: "Good to know" texts for 105 products in 10 languages, and the 24-hour terms of the trips that keep them.
- The desktop header no longer runs past the screen edge between 1024 and 1365 px in Russian, Spanish, French, Portuguese, Turkish and other languages; "Plan Your Trip" shows from 1200 px on desktop.

## 2026-12-22 (D-073)
- Fixed: installs failed because `package-lock.json` did not match `package.json` after an automatic update; Next.js and its fallback compiler are on the same version again.
- Speed: photos are sent at the size the screen needs, fewer and smaller font files, no animation library, lighter database reads.
- Fixed: unknown quote-request and transfer pages answered 200 instead of 404; photos used as page banners, category or guide photos, logos or transfers could be deleted while in use; tour pages scrolled sideways on phones; heading order and list markup for screen readers.
- Security: `TRUSTED_PROXY_HOPS`, limits on `/api/mcp` and on lookups per booking reference, Cross-Origin-Opener-Policy, stricter video links, daily clean-up of old rate-limit counters, patched `effect`.

## 2026-12-14 (D-071)
- Automatic slugs with availability check and 301s on change; "Translate into All Languages" (AI) for products, articles, pages and collections; migration `translation_sync`; 10 FAQs SQL.

All notable changes to this project are documented here. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/) once the application is released.

## [Unreleased]

### Added — Website Analytics & Content Views (2026-12-22, D-075)
- Dashboard → Overview → Website Analytics & Content Views: figures, trend, most and least viewed content, traffic sources, devices, browsers, languages, landing and exit pages, filters; Content report with sorting and CSV.
- `page_view` table, `POST/DELETE /api/views`, `GET /api/dashboard/website-analytics`, permission `analytics:view`.
- The cookie banner shows on every site, and its statistics text names our own visit counter.

### Added — Search improvements from the competitor review (2026-12-22, D-076)
- Search titles and descriptions for all fixed pages in 10 languages, and composed ones for every activity and city (place, duration, price).
- City pages are titled "… Tours, Excursions & Day Trips", show the number of trips and lowest price in search results, and link to the city guide.
- Structured data: one TravelAgency entity, ItemList on lists, FAQPage on products with FAQs, article images, cruise prices.
- Sitemap: `x-default`, product photos, transfer pages; hidden and noindex pages removed.
- Photos without alternative text use the translated activity or city name.
- Pages without their own photo share the site's picture.

### Fixed
- The homepage had no main heading in languages without homepage texts (French, Portuguese, Turkish).

### Added — SEO and structured data (2026-12-14, D-071)
- Search settings per page and language (Dashboard → SEO → Search settings per page): target phrase, related phrases, search title/description with a result preview, social share texts, canonical address, noindex. Stored in `seo_override`; empty fields keep the editor's texts.
- Tours, excursions, cruises and destinations now send full Open Graph and X card tags (title, description, URL, own photo, locale).
- Priced products are marked up as Product + TouristTrip with an Offer (price, USD, availability, SKU, brand); the rating only from published reviews.
- SEO overview also flags duplicate titles and descriptions per language, descriptions over 160 characters and target phrases missing from the title.
- robots.txt also blocks customer, book and pay pages.
- Footer link "Add Egypt Nilevia to your Google favorites" using Google's documented favorites deeplink.

### Added — Group prices and online checkout (2026-12-07, D-068)
- Optional group price bands per tour and excursion, shown on the tour page with a live total while choosing travellers.
- Priced tours and excursions book online and go to a checkout page; unpriced ones keep the enquiry.
- Checkout: PayPal account or debit/credit card without an account, bank transfer, InstaPay and Vodafone Cash, with logos.
- Several bank accounts (for example USD and EGP) with "Add another bank account" in payment settings.

### Added — Website, CMS, branding and dashboard enhancements (2026-12-07, D-067)
- Facts page and six legal pages (Privacy, Terms, Cookie Policy, Disclaimer, Refund & Cancellation, Cookie Preferences) in all 7 languages, with lawyer-review markers.
- Cookie consent with accept, reject and per-category choices, changeable at any time; analytics loads only after consent.
- Website Pages grouped into Main, Theme and Legal with languages, review state and preview.
- Tours mega menu: Red Sea Reefs, Desert and Oases, The Nile, History and Heritage.
- Footer: accepted payment marks and the CYBEROCO credit.
- Header and footer logo uploads (desktop, mobile, size) in the Homepage Builder.
- Reels "Feature on" (Home, About, Both, none), carousel and video popup with sound.
- Add staff member button; dashboard global search and Website button.

### Added — Premium content and catalogue redesign (2026-12-07, D-065)
- One tour card on every page (home, All Tours, All Excursions, You may also like, destinations, search, guides, saved): 4:3 photo, save heart, destination and duration, serif title, short text and From price.
- All Tours / All Excursions: navy page header, sticky filter panel with Reset all, mobile filter drawer, active filter chips, sort menu, empty state with reset.
- Tour detail: photo header, gallery with View all photos, fullscreen viewer and phone carousel, section tabs, itinerary timeline, video section, booking card with trust points, related cards. Breadcrumb now includes the destination.
- Product videos: upload MP4/WebM videos in the tour's Photos tab.
- Homepage Builder workspace: section list with show/hide and order, editor with Content, Background and Settings tabs, language completion dots, and a picker for the featured tours and excursions.
- Blog: New article opens an empty editor; meta title, meta description, focus keyword, canonical address, noindex and a social sharing photo per article. Premium article header.
- Website pages: photo header and an uploadable photo carousel on About, How to pay and the theme pages; longer English texts; redesigned About Us page.
- Travel guides: English starter guides for every destination without one, Explore tours/excursions buttons, gallery as a carousel.
- Dashboard: every photo and video field uploads from the computer (drag and drop, progress, replace, remove); no picking from the Media page.
- Navy palette updated to #071C2E, #0D2C45 and #153D59.

### Added — Luxury redesign of the website and dashboard (2026-12-07)
- New navy, teal and champagne palette with Cormorant Garamond headings across every public and dashboard page.
- Header with a desktop Tours mega menu (links plus featured experiences managed in Content → Tours Mega Menu) and a mobile drawer with a Tours accordion. Transparent over the hero, solid navy on scroll.
- Redesigned homepage: hero with photo or video, mobile image, overlay strength and focus point; floating search card; brand intro; journeys; Where to go; Travel Guide banner; day excursions; Find your kind of trip with category covers and descriptions; tailor-made block; newsletter; navy footer with destinations and guides.
- City Travel Guides: landing page, /travel-guide/[city] pages with table of contents, sections, gallery, video, FAQ, related experiences and destinations, SEO per language and JSON-LD. Dashboard → Travel Guides: list with filters, editor with Content, Sections, Photos, Experiences, SEO and Settings tabs, preview, publish per language.
- Tour Calendar at /tour-calendar showing real open departures by month.
- Blog at /blog with a featured story, category filter and search; old /travel-guide article links redirect.
- Categories: cover photo, description and visibility. Destinations: Featured flag.
- Translations of all new text in the 7 languages.

### Fixed — Upload errors explain themselves (2026-12-07)
- A photo upload that fails on the server now says why (media folder missing or read-only, disk full, image processing error, or the server's HTTP status) instead of "upload failed", and the error is written to the server log.

### Changed — Dashboard fixes and new palette (2026-12-07)
- Photo uploads no longer fail with "Cross-site request refused" on Hostinger.
- Tour Photos tab: upload the cover and gallery from the computer, with Replace, Delete, Move earlier and Move later; changes save straight away.
- Tours and excursions list: City filter, cover thumbnails and clearer type, booking, price, language and status badges.
- Prices tab is now "Traveller prices in USD": Adult, Child and Infant per person, optional season dates; no staff label or group size. Group size lives in Settings as capacity.
- Tour editor: new header with code, type and booking badges, tab bar, language selector showing Published, Draft or Empty, and the Texts form grouped into sections with a sticky save bar.
- Media page grouped into Upload and Browse panels.
- Dashboard palette: navy, ocean teal and champagne gold accents on a light grey background.

### Added — Integrations, filter dropdowns and more section photos (2026-12-03)
- Settings → Integrations: Google Analytics 4 (with a cookie consent prompt in 7 languages), Google Search Console verification, and PayPal keys (encrypted, with a connection test); status cards for bank transfer, InstaPay and Vodafone Cash.
- Filters on every dashboard list are dropdown menus showing the current choice; menus close on an outside click or Escape.
- Slim, modern scroll bars in the sidebar and wide tables.
- Photos for the Why us, tailor-made and newsletter homepage sections.

### Changed — Dashboard visual polish, round 2 (2026-12-03)
- Overview: Nile welcome banner with shortcuts, larger metric cards with change against the previous period and sparklines, a daily bookings chart (bookings, travellers, cancellations), next booked departures with photos and dates, quick-action tiles, recent staff activity and a top-experiences panel. All live data.
- Every page: banded page header with an accent, filter bars as cards, richer sidebar (menu sections, glowing current group, link to the website) and header (stronger Create button, profile menu), and nicer photo drop areas.

### Changed — Dashboard visual polish (2026-12-02)
- New dashboard palette (navy, royal blue, soft blue, teal, mint, lavender, ivory) and soft shadows; no gold.
- Richer sidebar with tinted group icons and a clear current-page marker, in both expanded and collapsed states; frosted header.
- Metric cards with coloured icon chips and hover lift on Overview and Analytics; all panels share one card style.
- Refined buttons, inputs, tables (header band, striped rows, hover), menus, drag-and-drop areas and filter tabs. Motion is off when the device asks for reduced motion.

### Fixed — Dashboard redesign R9–R10: responsive pass and audit (2026-12-02)
- Wide tables no longer push dashboard pages sideways on phones; analytics tables are keyboard scrollable.
- New browser test opens every sidebar page and a detail page of each kind, on desktop (accessibility rules) and on a phone (no sideways scroll). Audit report in DASHBOARD_AUDIT.md.

### Added — Dashboard redesign R4–R8 (2026-12-02)
- Bookings: tick rows and assign or unassign them in one step; coloured status labels.
- Destinations: actions menu (edit, view, publish or unpublish, move earlier or later, archive with confirmation).
- Enquiries and support: shared filters (status, type, handler), search, clear filters, coloured statuses and quick status changes.
- Articles: coloured statuses and an actions menu (publish now, take offline, delete with confirmation). FAQs, testimonials, reels, menus and blog categories can be moved earlier or later.
- Marketing: new Coupons page (create, edit, switch on or off, delete unused; the booking engine already applies them) and Newsletter page (sign-ups by status, search, CSV export of confirmed subscribers, which needs customer:export).
- Settings: new System health page with live database, storage, email queue, scheduled jobs, PayPal and site address checks; secrets are never shown.

### Added — Dashboard redesign R4 (part 1): product row actions (2026-12-02)
- Each tour or excursion row has an actions menu: edit, view on website, duplicate as draft, publish or unpublish, feature, move earlier or later in the featured order, and archive with confirmation. Results show as notifications; the server checks each permission and audits every change.
- "Featured, in website order" filter lists featured products in the order the website shows them.

### Added — Dashboard redesign R3: Overview and Analytics (2026-12-02)
- Overview stat cards are fully clickable and open the matching filtered page.
- New Analytics page: booking value by day or month (empty periods shown), and the mix by booking source, country and language with links to the full reports.
- All dashboard pages use the admin palette and corner sizes.

### Changed — Dashboard redesign R2: shell (2026-12-02)
- New navy admin palette, grouped sidebar with icons that expands, collapses (remembered per browser, labels on hover) and opens as a drawer on phones.
- Header with breadcrumbs, a permission-filtered "Create" menu and a user menu with name, role and sign out.
- Restyled page headers, buttons, tables, filter tabs, search and paging across all dashboard pages; Blog Categories, Blog Tags and Authors added to the sidebar.

### Added — Starter catalogue (2026-12-02)
- 22 tours and 43 excursions in 7 languages with original descriptions, itineraries and inclusions, each under its departure city (D-058). USD prices where the source showed them; otherwise "price on request". Photos to be added by the owner.

### Added — Phase 9: Payments & Finance (2026-12-01)
- PayPal Orders v2 (sandbox or live by `PAYPAL_ENV`): server-side order and capture, verified webhooks stored once, refunds through PayPal (D-053).
- Pay page for every booking (`/{locale}/pay/{reference}?k=…`) in 7 languages: deposit or full balance, PayPal, transfer details with receipt upload or transaction number, payment history and a printable receipt (D-054, D-056).
- Payment status, paid and refunded amounts derived only from payment records; paid bookings waiting for payment are confirmed automatically; transfers being checked keep the booking open (D-055).
- Payment emails in 7 languages (being checked, received, rejected, refunded) and customer notifications; the "awaiting payment" email now links to the pay page.
- "Pay now" on the booking confirmation, Track Booking and the customer account.
- Dashboard: Payments overview with filters, Payment verification with private receipts, Outstanding balances (and cancelled bookings still holding money), Refunds, Revenue by month and method with CSV export, a payments panel on each booking (approve, reject, record cash or transfers, refund), Settings → Payments (methods, wording per language, deposits, payment before confirmation).
- Tests: 4 ledger unit tests, 5 payment integration tests (fake PayPal API), E2E pay page in English and Arabic with axe.

### Added — Phase 8: Multilingual System (2026-12-01)
- Translation manager (Settings → Translations): completeness per language and content type, filters for missing and draft texts, links to the right editor; legal pages count only after legal review.
- Editors show the English text beside the language being translated.
- Email templates page: every customer email previewed in every language (D-052).
- E2E: 7 languages × 8 pages for `lang`, `dir` and axe, plus hreflang checks.

### Added — Phase 7: CMS & Media Management (2026-12-01)
- Homepage builder (order, show or hide, texts per language, featured items, testimonials and reels sections), pages and legal pages, travel-guide articles with drafts, scheduling (Cairo time) and publishing rules.
- FAQs, testimonials, reels, banners (shown in the site header between dates), menu links, travel-guide categories, tags and authors (D-051).
- Media library: folders, tags, crop and rotate from the original, focal point, Trash with restore and empty, usage tracking, video library with MP4/WebM uploads.
- Content quality report.

### Fixed
- Dashboard links inside sentences are underlined (WCAG link-in-text-block).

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

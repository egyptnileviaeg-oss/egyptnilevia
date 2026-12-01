# Features — Egypt Nilevia

Feature inventory derived from the master brief. Status legend: ⬜ planned · 🟨 in progress · ✅ verified (tests or recorded manual check) · ⏸ deferred.
"Phase" uses the proposed order in `ROADMAP.md`.

A feature is only marked ✅ when it works against the database, enforces permissions server-side, and has a passing test. No fake buttons, placeholder forms, or hardcoded statistics.

## 1. Public website

| Feature | Phase | Status | Notes |
|---|---|---|---|
| Header: 8 main links, language selector, search, saved, login/register/account, booking access | 1 → 3 | 🟨 | Phase 1–2 done: responsive header, drawer, language preference, account icon (signed-in customers go to their account). Currency selector removed, USD only (D-028). Links from `NavigationMenu` (Phase 3). |
| Homepage hero: video + poster + editable copy + 2 CTAs + discovery search | 3 | ⬜ | Poster is LCP; video lazy (ARCHITECTURE §9). |
| Homepage: intro, 3 featured tours, 3 featured excursions, 3 destinations, experiences, why-us, reviews, reels, tailor-made CTA, journal, newsletter | 3 | ⬜ | Each a `HomepageSection`; selections and order chosen in the dashboard. Reviews only from approved `Review`s; section hidden if none exist. No invented awards. |
| Footer: Explore, Company, Customer Support, Legal, social links, contact, copyright, cookie preferences | 1 → 3 | 🟨 | Phase 1 done: link groups, logo, copyright. Social links, contact details and the consent control arrive with their data in Phase 3. |
| Tours catalogue `/tours` | 3 | ⬜ | Search; filters: destination, category, duration, price, availability (date); sort; pagination; grid/list. |
| Excursions catalogue `/excursions` | 3 | ⬜ | Same engine, `type = EXCURSION`. |
| Product detail pages | 3 | ⬜ | Gallery, video, itinerary, included/excluded, important info, pickup, requirements, cancellation policy, price from, FAQ, reviews, related, JSON-LD. |
| Destinations `/destinations` + 8 detail pages | 3 | ⬜ | Hero, intro, description, highlights, tours, excursions, articles, gallery, FAQs, SEO. More destinations addable. |
| Tailor-made tours 5-step form | 3 | ⬜ | See §1.1. Creates an `Enquiry`, never a booking. |
| Travel guide: list, 4 categories, tags, featured, article detail, related, author, reading time, sharing | 3 | ⬜ | Reference site has no articles yet; content to be written. |
| Theme pages: History & Heritage, The Nile, Deserts & Oases, Red Sea Reefs | 3 | ⬜ | `Page` template THEME linked to article category, destinations, products. |
| About / Our Story, Contact, FAQ, How to Pay, Search, Track Booking, Saved Experiences, Leave a Review | 3–5 | ⬜ | Track Booking live in Phase 4; Leave a Review live in Phase 5. |
| Legal: Privacy, Terms, Cookies, Disclaimer, Refunds & Cancellation | 3 | ⬜ | Editable; unpublished until owner/legal review recorded (`legalReviewedAt`). |
| Newsletter: double opt-in, consent record, unsubscribe | 3 | ⬜ | |
| Cookie consent / preferences | 3 | ⬜ | Only strictly-necessary cookies before consent; no third-party trackers by default. |
| Global search (tours, excursions, destinations, articles) | 3 | ⬜ | PostgreSQL FTS + trigram (D-013), filters, empty states. |
| Partner portal | — | ⏸ | Q13. |

### 1.1 Tailor-made enquiry form (5 steps, per the brief)
1. **Personal:** full name, email, phone, country (select), preferred contact (email / phone / WhatsApp).
2. **Travel:** destinations (multi-select from `Destination`), start date or flexible-dates toggle, duration (days), adults, children (+ ages).
3. **Preferences:** history & ancient sites, beaches & Red Sea, desert & adventure, Nile cruises, food & culture, photography, relaxation (multi-select); who is travelling (solo/couple/family/friends/group).
4. **Accommodation & transport:** accommodation level, transport preference, tour style (private / small group / help me choose).
5. **Budget & notes:** estimated budget + currency, special occasion, accessibility requirements, notes, consent checkbox.
Client validation (React Hook Form + Zod) mirrors server validation; progress persisted in session storage; honeypot + rate limit; confirmation email to customer and dashboard notification to staff.

## 2. Booking engine (Phase 4)

| Feature | Status |
|---|---|
| Availability rules: daily, weekly, seasonal, specific dates, start times, capacity | ⬜ |
| Departures: remaining seats, closed/blocked dates, manual overrides, cut-off times, min/max quantities | ⬜ |
| Pricing: adult/child/infant, seasonal tiers, group bands, private pricing, options/extras, taxes/fees, coupons | ⬜ |
| Booking flow: tour → date → participants → options → travellers → pickup → coupon → review → payment method → submit → reference → status | ⬜ |
| INSTANT and ON_REQUEST modes per product (D-015) | ⬜ |
| Snapshots of product, price and currency on each booking | ⬜ |
| Holds with expiry; overbooking prevention (D-010) | ⬜ |
| Booking history (`BookingEvent`), internal and customer notes | ⬜ |
| Track booking by reference + email | ⬜ |

### 2.1 Booking status machine
```
PENDING ──confirm──▶ AWAITING_PAYMENT ──paid per rules──▶ CONFIRMED ──departure day──▶ IN_PROGRESS ──▶ COMPLETED
   │                     │                                   │
   └──────cancel─────────┴────────────cancel─────────────────┴──▶ CANCELLED ──refund done──▶ REFUNDED
```
- INSTANT products skip `PENDING` when seats are reserved.
- A booking can go `PENDING → CONFIRMED` directly when no prepayment is required (configurable).
- Only staff with the matching permission, or a verified payment event, can trigger transitions. Every transition writes a `BookingEvent`.
- Payment status (`UNPAID … REFUNDED`, `FAILED`) is derived from the payment ledger (D-016).

## 3. Customer portal (Phase 5)
**Done in Phase 2 (✅ tested):** registration, email verification, sign-in, sign-out, password recovery, account settings with signed-in devices and revoke, in 7 languages.

Registration, verification, login, password recovery, profile & personal details, country/contact, booking history, upcoming trips, booking detail & tracking, payment history, downloadable receipts/invoices, saved experiences, reviews for completed bookings, support requests, notifications, language & currency preference, account security (sessions, password, optional 2FA), account data export and deletion request. Customers can only ever read their own records (enforced in queries by `customerId`, tested).

## 4. Administration dashboard (Phases 6–10)
Sidebar groups and modules follow the brief exactly (Overview, Bookings, Tours & Excursions, Customers, Content Management, Media Management, Payments & Finance, Marketing, SEO, Staff & Access, Settings). Each route declares a permission; navigation is generated from the same registry.

| Module group | Phase | Key verifications |
|---|---|---|
| Overview (KPIs, trends, recent/staff activity, date filters) | 6 | Every figure traced to a query with a test fixture. |
| Bookings (list, calendar, upcoming departures, pending, cancelled, refunds, requests, new booking) | 6 | Confirm/cancel/assign/notes/export/print with permission tests. |
| Tours & Excursions (editor, categories, destinations, availability, seasonal pricing, options, reviews) | 6 | |
| Customers (list, profiles, enquiries inbox, reviews, saved, support) | 6 | Enquiry → booking conversion. |
| Content (homepage builder, pages, menus, blog, categories, tags, testimonials, FAQs, reels, contact info, social, legal) | 7 | |
| Media (library, upload, editor, video library, galleries, trash) | 6–7 | Usage report blocks deletion of in-use assets. |
| Payments & Finance (overview, methods, verification queues per method, PayPal transactions, refunds, revenue, outstanding, exports) | 9 | |
| Marketing (coupons, discounts, featured tours, newsletter, campaigns, segments, banners) | 6–7 | Email campaigns require consent-based segments. |
| SEO (overview, page/product/destination/blog SEO, redirects, broken links, image SEO, sitemap, robots, structured data) | 10 | |
| Staff & Access (staff, users, roles, permissions, invitations, activity logs, login history) | 2 → 6 | ✅ Phase 2: staff list, invite, roles, suspend/reactivate, invitations, login history, activity log (tested). Role permission editor UI and customer user management: Phase 6. |
| Settings (general, company, languages, translations, currencies, payment config, SMTP, email templates, notifications, booking settings, PWA, backups, system health, cache, error logs, maintenance mode) | 6–10 | SMTP password and API secrets are environment-only; UI shows configured/not configured. |
| In-dashboard notifications (new bookings, enquiries, payments awaiting verification, departures, cancellations, messages, alerts) | 6 | |
| Reports (bookings, revenue, product, destination, customers, cancellations, payments, outstanding, staff activity) + CSV + print | 6 | |
| Install App button (PWA) | 10 | Detects support / installed state; guidance where no native prompt. |

## 5. Multilingual (Phases 1, 3, 8)
7 locales; per-entity translation status; translation editor with source/target compare; missing-translation reports; Arabic RTL with Cairo; Chinese typography; no translation widgets (D-007).

## 6. Payments (Phase 9)
PayPal (sandbox/live, orders, capture, webhooks, refunds); bank transfer, InstaPay, Vodafone Cash (instructions, reference, proof upload, verify/reject with reason); deposits and balances; refunds; reconciliation; exports. No automated InstaPay or Vodafone Cash integration is claimed.

## 7. Communication (Phases 2–6)
Contact form → enquiries inbox (statuses New, Open, In Progress, Replied, Converted, Closed; assignment; notes; replies; follow-ups); SMTP; editable branded email templates for: welcome, verification, password reset, booking received, confirmed, payment received, payment rejected, cancelled, refund updates, tour reminders, contact enquiry acknowledgment, staff invitation.

## 8. Acceptance test scenarios (brief Part 21)
Tracked in `tests/e2e` from Phase 2 onward; each maps to a phase exit:

| # | Scenario | Phase |
|---|---|---|
| 1–2 | Customer registers; verifies account | 2 ✅ (`tests/e2e/accounts.spec.ts`) |
| 3–6 | Books available tour; availability decreases; no overbooking under concurrency; correct status | 4 |
| 7–8 | Finance verifies manual payment; booking status updates | 9 |
| 9 | Unauthorized staff blocked | 2 ✅ (`tests/integration/rbac.test.ts`) / 6 |
| 10 | Customer cannot access another customer's booking | 5 |
| 11–14 | Admin edits tour, replaces cover image, publishes blog, changes homepage featured content | 6–7 |
| 15–16 | Arabic RTL; missing translations identified | 8 |
| 17 | PWA installation where supported | 10 |

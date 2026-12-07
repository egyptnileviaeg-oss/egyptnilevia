# Features — Egypt Nilevia

Feature inventory derived from the master brief. Status legend: ⬜ planned · 🟨 in progress · ✅ verified (tests or recorded manual check) · ⏸ deferred.
"Phase" uses the proposed order in `ROADMAP.md`.

A feature is only marked ✅ when it works against the database, enforces permissions server-side, and has a passing test. No fake buttons, placeholder forms, or hardcoded statistics.

## 1. Public website

| Feature | Phase | Status | Notes |
|---|---|---|---|
| Header: 8 main links, language selector, search, saved, login/register/account, booking access | 1 → 3 | ✅ | Links from `NavigationMenu`. USD only (D-028). |
| Homepage hero: video + poster + editable copy + 2 CTAs + discovery search | 3 | ✅ | Copy from `HomepageSection`; poster first, video attaches after load and is skipped for reduced motion / data saver. Media itself arrives in Phase 7. |
| Homepage: intro, 3 featured tours, 3 featured excursions, destinations, experiences, why-us, reviews, reels, tailor-made CTA, journal, newsletter | 3 | ✅ | Each a `HomepageSection` (seeded, 7 languages). Sections with no data hide themselves. Why-us seeded disabled until the owner confirms facts; reels need media (Phase 7). |
| Footer: Explore, Company, Customer Support, Legal, social links, contact, copyright, cookie preferences | 1 → 3 | ✅ | Menus from the database; contact and social links shown once filled in. Cookie preferences link opens the cookie policy (D-036). |
| Tours catalogue `/tours` | 3 | ✅ | Keyword, destination, experience, duration, price, sort, pagination. Date availability filter in Phase 4. |
| Excursions catalogue `/excursions` | 3 | ✅ | Same engine, `type = EXCURSION`. |
| Product detail pages | 3 | ✅ | Facts, gallery, itinerary, included/excluded, good to know, pickup, FAQ, reviews, related, JSON-LD, enquiry and save. Video in Phase 7. |
| Destinations `/destinations` + 8 detail pages | 3 | ✅ | Original copy in 7 languages (D-038); highlights, tours, excursions, other destinations. Gallery with media (Phase 7). |
| Tailor-made tours 5-step form | 3 | ✅ | See §1.1. Creates an `Enquiry`, never a booking. |
| Blog (/blog): list, 4 categories, search, featured story, article detail, related, author, reading time, sharing | 3 | ✅ | Moved from /travel-guide (D-064); old links redirect. |
| City Travel Guides (/travel-guide/[city]): sections, gallery, related experiences, SEO per language; dashboard module | D-064 | ✅ | One guide per destination; drafts and preview. |
| Tour Calendar (/tour-calendar): real open departures by month | D-064 | ✅ | |
| Tours mega menu with featured experiences managed in the dashboard | D-064 | ✅ | |
| Theme pages: History & Heritage, The Nile, Deserts & Oases, Red Sea Reefs | 3 | ✅ | `Page` THEME with original copy in 7 languages, destinations and articles of the theme. |
| About / Our Story, Contact, FAQ, How to Pay, Search, Track Booking, Saved Experiences, Leave a Review | 3–5 | ✅ | Track Booking finds online bookings; reviews are written from the account for completed bookings (Phase 5). |
| Legal: Privacy, Terms, Cookies, Disclaimer, Refunds & Cancellation | 3 | ✅ | Published only after a recorded legal review (D-037); until then an honest notice, `noindex`. Texts from the owner (Q11). |
| Newsletter: double opt-in, consent record, unsubscribe | 3 | ✅ | Button-press confirmation (D-039). Sending newsletters is a later dashboard feature. |
| Cookie consent / preferences | 3 | ✅ | No banner: only strictly necessary cookies are used (D-036). |
| Global search (tours, excursions, destinations, articles) | 3 | ✅ | In-memory over the cached published records, accent- and case-insensitive in every script. |
| Partner portal | — | ⏸ | Q13. |

### 1.1 Tailor-made enquiry form (5 steps, per the brief)
1. **Personal:** full name, email, phone, country (select), preferred contact (email / phone / WhatsApp).
2. **Travel:** destinations (multi-select from `Destination`), start date or flexible-dates toggle, duration (days), adults, children (+ ages).
3. **Preferences:** history & ancient sites, beaches & Red Sea, desert & adventure, Nile cruises, food & culture, photography, relaxation (multi-select); who is travelling (solo/couple/family/friends/group).
4. **Accommodation & transport:** accommodation level, transport preference, tour style (private / small group / help me choose).
5. **Budget & notes:** estimated budget + currency, special occasion, accessibility requirements, notes, consent checkbox.
Native form validation per step mirrors the server's Zod validation; progress persisted in session storage; honeypot + rate limit; confirmation email to customer and dashboard notification to staff.

## 2. Booking engine (Phase 4)

| Feature | Status |
|---|---|
| Availability rules: daily, weekly, seasonal (date range), specific dates, start times, capacity | ✅ engine and tests; entered in the product editor (Phase 6) |
| Departures: remaining seats, closed and blackout dates, staff overrides kept by the daily job, cut-off times, min/max travellers | ✅ (overrides are set in the Phase 6 editor) |
| Pricing: adult/child/infant, seasonal tiers, group bands, private pricing, options/extras, pickup fees, taxes/fees, coupons, deposit | ✅ calculated on the server only |
| Booking flow: date → travellers → extras → traveller details and pickup → coupon, payment method and review → submit → reference → status (the brief's 12 steps in 5 screens) | ✅ guest and signed-in |
| INSTANT and ON_REQUEST modes per product (D-015, D-042) | ✅ |
| Snapshots of product, price and currency on each booking | ✅ |
| Holds with expiry; overbooking prevention (D-010, D-040) | ✅ concurrency tested |
| Booking history (`BookingEvent`), internal notes | ✅ dashboard: bookings list, detail, confirm, cancel, notes |
| Track booking by reference + email | ✅ |
| Booking emails in 7 languages (received, confirmed, awaiting payment, cancelled) and staff notice | ✅ |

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

**Done in Phase 5 (✅ tested), in 7 languages:** account overview (next trip, counts, latest notifications), booking history (upcoming, past and cancelled), booking detail (summary, price lines, payments, history, print or save as PDF, ask a question, request cancellation, write a review), payments page, saved experiences, reviews for completed bookings, notifications, support requests with replies, profile (name, phone, country, language; USD only), data export (JSON) and deletion request, security (password, optional two-step sign-in with backup codes, signed-in devices). Staff: Dashboard → Customer Support inbox with replies and status. Not yet: online payment and PDF receipts/invoices (Phase 9).

Registration, verification, login, password recovery, profile & personal details, country/contact, booking history, upcoming trips, booking detail & tracking, payment history, downloadable receipts/invoices, saved experiences, reviews for completed bookings, support requests, notifications, language & currency preference, account security (sessions, password, optional 2FA), account data export and deletion request. Customers can only ever read their own records (enforced in queries by `customerId`, tested).

## 4. Administration dashboard (Phases 6–10)
Sidebar groups and modules follow the brief exactly (Overview, Bookings, Tours & Excursions, Customers, Content Management, Media Management, Payments & Finance, Marketing, SEO, Staff & Access, Settings). Each route declares a permission; navigation is generated from the same registry.

| Module group | Phase | Key verifications |
|---|---|---|
| Overview (KPIs, trends, recent/staff activity, date filters) | 6 | ✅ Phase 6: figures from queries with a date filter, per-permission sections (tested). |
| Bookings (list, calendar, upcoming departures, pending, cancelled, refunds, requests, new booking) | 6 | ✅ Phase 6: list and filters, edit, assign, confirm, cancel, notes, new booking, departures, CSV export, voucher (tested). Calendar and refunds: Phase 9. |
| Tours & Excursions (editor, categories, destinations, availability, seasonal pricing, options, reviews) | 6 | ✅ Phase 6: full editor, publish rules, schedules, departures, closed dates, destinations, categories, review moderation (tested). |
| Customers (list, profiles, enquiries inbox, reviews, saved, support) | 6 | ✅ Phase 6: accounts and guest bookers, profiles with notes, enquiry assignment and conversion to a booking (tested). |
| Content (homepage builder, pages, menus, blog, categories, tags, testimonials, FAQs, reels, contact info, social, legal) | 7 | |
| Media (library, upload, editor, video library, galleries, trash) | 6–7 | ✅ Phase 6: upload, library, alt text in 7 languages, deletion blocked while in use (D-045). Editor, video, Trash: Phase 7. |
| Payments & Finance (overview, methods, verification queues per method, PayPal transactions, refunds, revenue, outstanding, exports) | 9 | |
| Marketing (coupons, discounts, featured tours, newsletter, campaigns, segments, banners) | 6–7 | Email campaigns require consent-based segments. |
| SEO (overview, page/product/destination/blog SEO, redirects, broken links, image SEO, sitemap, robots, structured data) | 10 | |
| Staff & Access (staff, users, roles, permissions, invitations, activity logs, login history) | 2 → 6 | ✅ Phase 2: staff list, invite, roles, suspend/reactivate, invitations, login history, activity log. ✅ Phase 6: create, rename, delete custom roles and edit permissions (tested). |
| Settings (general, company, languages, translations, currencies, payment config, SMTP, email templates, notifications, booking settings, PWA, backups, system health, cache, error logs, maintenance mode) | 6–10 | SMTP password and API secrets are environment-only; UI shows configured/not configured. |
| In-dashboard notifications (new bookings, enquiries, payments awaiting verification, departures, cancellations, messages, alerts) | 6 | |
| Reports (bookings, revenue, product, destination, customers, cancellations, payments, outstanding, staff activity) + CSV + print | 6 | ✅ Phase 6: booking and revenue report by product, month, day, source, language, country or status, with CSV. Payment reports: Phase 9. |
| Install App button (PWA) | 10 | Detects support / installed state; guidance where no native prompt. |

## 5. Multilingual (Phases 1, 3, 8)
7 locales; per-entity translation status; translation editor with source/target compare; missing-translation reports; Arabic RTL with Cairo; Chinese typography; no translation widgets (D-007).

## 6. Payments (Phase 9)
PayPal (sandbox/live, orders, capture, webhooks, refunds); bank transfer, InstaPay, Vodafone Cash (instructions, reference, proof upload, verify/reject with reason); deposits and balances; refunds; reconciliation; exports. No automated InstaPay or Vodafone Cash integration is claimed.
Built in Phase 9: pay page per booking (deposit or balance), PayPal, manual methods with private receipts checked by staff, ledger-derived payment status with automatic confirmation, refunds, outstanding balances, revenue report and CSV, printable receipts (D-053 – D-056).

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

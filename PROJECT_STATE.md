# Project State — Egypt Nilevia

> Read this file first at the start of every work session, then `ROADMAP.md` and `DECISIONS.md`.

| Field | Value |
|---|---|
| Last updated | 2026-12-07 |
| Current phase | **Phases 7, 8 and 9** (complete, awaiting approval). Phase 6 delivered; staging live on Hostinger (D-050). |
| Last verified checkpoint | Luxury redesign (D-064): build, typecheck, lint, unit 66/66, Playwright screenshots of home, mega menu, guide, calendar, blog, mobile drawer and the guide editor (2026-12-07). Integration and e2e suites not re-run. Earlier, dashboard fixes and palette (D-063): lint, typecheck, unit 66/66, integration 108/108, Playwright/axe 243 passed + staff flow re-run green, 6 skipped by design (2026-12-07). Earlier, Phases 7–9: build, typecheck, lint, unit 66/66, integration 98/98 (MariaDB), Playwright/axe 244 passed, 6 skipped by design (2026-12-01) |
| Next phase | Phase 10 — SEO, PWA & Security |
| Application code | Next.js 16 app on MySQL (Prisma 7): locale routing, design system, customer accounts, staff dashboard with 2FA and roles, email outbox. Public website on real data in 7 languages: homepage sections, catalogues, destinations, travel guide, theme and content pages, search, contact/tailor-made/newsletter forms, track booking, saved items, sitemap/robots, real 404s; dashboard enquiries inbox. Booking engine: availability, server-side pricing, booking pages in 7 languages, no overbooking, holds, status rules, emails, dashboard bookings with confirm/cancel/notes. Customer portal: bookings, payments, reviews, notifications, support requests (with staff inbox), profile, data export, deletion request, password and optional two-step sign-in. Admin dashboard: overview figures, bookings tools (edit, assign, new booking, export, voucher), product editor with photos, prices, schedules and publishing, destinations, categories, customers, reviews, enquiry conversion, roles, reports with CSV, settings, image upload. |

## 1. Repository audit (2026-12-01)

| Item | Finding |
|---|---|
| Repository | `egyptnileviaeg-oss/egyptnilevia` (private), created 2026-11-30 |
| Commits / branches | **Empty.** No commits, no `main` branch, no files. |
| Dependencies / config | None. No `package.json`, no lockfile, no framework config. |
| Assets | None. **The EGYPT NILEVIA logo is not in the repository and was not uploaded to the project.** |
| Existing functionality to preserve | None. Nothing can be overwritten. |
| Conclusion | Greenfield project. The preferred architecture from the master prompt applies (see `ARCHITECTURE.md`, `DECISIONS.md`). |

## 2. Reference site review (benutours.com) — structure only

Reviewed on 2026-12-01 for **structure and information architecture only**. `robots.txt` allows the reviewed pages (it disallows `/api`, login, register, checkout, track-booking and bookmarks paths, which were not visited). No content, images or prices were copied into this repository.

| Page | Structural findings used in this plan |
|---|---|
| `/en/excursions` | 44 excursions on one page. Filters: destination (8), experience type (4: *Sea & islands*, *Desert adventures*, *Culture & discovery*, *Slow moments*), sort (recommended, price asc/desc). Card: image, "selection" badge, destination, experience type, title, summary, duration, "From" price. Distribution: Hurghada 23, Marsa Alam 16, Sharm El Sheikh 4, El Gouna 1; **no excursions depart from Cairo, Luxor, Aswan or Alexandria**. 7 entries show "Timing on request" with an identical round "From" price, i.e. concept itineraries without confirmed pricing. Prices are shown in EGP with non-round decimals, which suggests conversion from another currency. A display-currency switcher (EGP, USD, EUR, CNY) is labelled "estimates only". |
| Excursion detail (1 sampled) | Gallery, duration, numbered itinerary stops, included list, available weekdays + calendar, FAQ list, "before you go" notes, related excursions. **Booking is by request/quotation**, not instant; the widget asks for preferred date, group size and departure location. Variants (e.g. Regular / Premium) exist within one listing. |
| `/en/destinations` | 8 destinations (same eight as the brief). Cards: image, index number, name. Detail pages exist per destination. |
| `/en/tailor-made-tours` | 4-step enquiry form (details → trip → preferences → budget & notes). Includes "who is travelling" and WhatsApp as a contact method; both are adopted in our 5-step design (see `FEATURES.md`). |
| `/en/travel-guide` | 4 theme cards only (Heritage, The Nile, Deserts & oases, Red Sea reefs). **No individual articles, categories or pagination exist.** |
| `/en/the-nile` (theme page) | Hero → intro → related destinations → related excursions/articles → CTA. Heritage, Deserts and Red Sea pages share the theme pattern. |

**Not done in Phase 0, deliberately:** inspecting all 44 detail pages and collecting text or images. The brief allows reuse "only where reuse is authorized". That authorization has not been confirmed (see open question Q2). Bulk collection happens in the content-import task (Phase 3b in the proposed order, `ROADMAP.md`) once authorization or an export is provided.

## 3. Blockers and open questions for the owner

Questions are numbered so answers can be referenced. Items marked **Blocker** stop a phase from starting or finishing. Phase numbers follow the proposed order in `ROADMAP.md`. Everything else has a documented working assumption in `DECISIONS.md`.

| # | Question | Blocks | Working assumption until answered |
|---|---|---|---|
| Q1 | ~~Logo files~~ **Received 2026-12-01** as JPEGs (white and black backgrounds); all variants generated from them (`brand/README.md`). A vector original would help print, but the owner considers the logo delivered. | Closed | Raster variants are used. |
| Q2 | ✅ **Answered 2026-12-01:** take ideas from BENU, all wording must be Egypt Nilevia's own (D-032). ~~**BENU content rights.** Is BENU TOURS affiliated with Egypt Nilevia, or do you have written permission to reuse its excursion text and images? Can you provide an export (CSV/JSON/spreadsheet) instead of scraping?~~ | Closed | No import. Products are written as original Egypt Nilevia content from facts the owner confirms. |
| Q3 | ✅ **Answered 2026-12-01: US dollars** (D-028). ~~**Pricing and settlement currency.** Which currency do you price and charge in? Note: **PayPal does not support EGP**, so PayPal charges must be in USD, EUR or another supported currency.~~ | Closed | All prices and charges in USD. |
| Q4 | **Built both (D-042); still to choose per product.** **Instant booking vs request.** Should some products be instantly bookable against live availability, or are all bookings "request → confirm"? | Phase 4 | Supported per product: `INSTANT` or `ON_REQUEST`. Default `ON_REQUEST` until availability is managed. |
| Q5 | **Built (D-055): a deposit can be set per product; default full payment.** **Deposits.** Deposit % or fixed amount, when the balance is due, and per-method rules. | Phase 9 | Configurable per product, default full payment. |
| Q6 | **Still needed for the footer and contact page; can now be typed in Dashboard → Settings (D-049).** **Company legal details** for invoices and footer: legal entity name, Ministry of Tourism licence number, tax registration, address, phone, WhatsApp. Are you required to issue ETA e-invoices / e-receipts? | Phase 9 (invoices), Phase 3 (footer) | Documents are issued as "booking receipts" / "pro-forma invoices" until tax requirements are confirmed. |
| Q7 | ✅ **Answered 2026-12-01:** no translators; the built-in translations are final (D-030). ~~**Translations.** Who provides Arabic, Russian, Italian, German, Chinese and Spanish copy? May AI-drafted translations be stored as *Draft / Needs Review* for a human reviewer?~~ | Closed | Claude writes all 7 languages; no Google Translate. |
| Q8 | **Still needed: the homepage hero shows a brand panel until photos or video exist.** **Media.** Source and licence of the hero video and photography. | Phase 3 (hero) | Hero renders with a poster image; video is added once a licensed file exists. |
| Q9 | ✅ **Answered 2026-12-01:** domain egyptnilevia.com, Hostinger Cloud, MySQL (D-027). Still to confirm in Phase 11: MySQL and Node versions on the plan, SMTP mailbox. ~~**Hosting, domain and email.** Preferred host / budget, the production domain, and the email-sending domain or SMTP provider.~~ | Mostly closed | See `DEPLOYMENT.md` §2. |
| Q10 | **Tours vs excursions.** Confirm: *Tours* are multi-day packages (e.g. Nile cruises, Cairo + Luxor), *Excursions* are day trips from a resort/city. | Phase 3 | One `Product` model with a `type` of `TOUR` or `EXCURSION`. |
| Q11 | **Still needed: legal pages show a "being prepared" notice and are not indexed until texts are reviewed (D-037).** **Policies.** Cancellation and refund terms, child age bands, pickup zones/hotel lists, and legal page texts (to be reviewed by your lawyer). | Phase 4 / Phase 3 legal pages | Legal pages ship as unpublished drafts. Child = 2–11, infant = 0–1, configurable. |
| Q12 | **Still needed: type them in Dashboard → Settings → Payments, then switch each method on.** **Manual payment details:** bank account(s), InstaPay address, Vodafone Cash wallet number. | Phase 9 | Configured in the dashboard; the methods stay disabled until filled in. |
| Q13 | **Partner portal.** Is an operator/partner portal needed in the first release? | — | Deferred to after launch; the schema leaves room for it. |

## 4. Technical risks identified

1. ~~**Phase order in the brief builds the public website (Phase 2) before the database (Phase 3).**~~ The brief also forbids hardcoded/placeholder content. Building pages first would produce throwaway hardcoded pages. Resolved: database + auth now come before the public website (D-014, approved by owner 2026-12-01).
2. **Translations, media and SEO are listed late (Phases 7, 8, 10) but every earlier table and page depends on them.** Their data model and routing are built in from Phase 1–3; the later phases deliver the management UIs.
3. ~~**PayPal and EGP**~~ — resolved: USD only (D-028).
4. **Video weight** — a cinematic hero video can damage LCP. Mitigation in `ARCHITECTURE.md` §9.
5. **Arabic and Chinese full-text search** — MySQL FULLTEXT has no Arabic stemming and needs the ngram parser for Chinese (D-027). Relevance is tested in Phase 3; an external engine only if needed.
6. ~~**Content rights**~~ — resolved: original wording only (D-032).
7. **Hostinger limits** — MySQL version (CHECK constraints need ≥ 8.0.16), Node 22 availability and outbound HTTPS must be confirmed before go-live (`DEPLOYMENT.md` §2).

## 5. Phase status

| Phase | Status |
|---|---|
| 0 Discovery & Architecture | ✅ Complete — approved 2026-12-01 |
| 1 Brand Foundation & Design System | ✅ Complete — approved 2026-12-01 |
| 2 Database & Authentication | ✅ Complete — approved 2026-12-01 |
| 3 Public Website | ✅ Complete |
| 4 Booking Engine | ✅ Complete |
| 5 Customer Portal | ✅ Complete |
| 6 Administration Dashboard | ✅ Complete |
| 7 CMS & Media | ✅ Complete — awaiting owner approval |
| 8 Multilingual System | ✅ Complete — awaiting owner approval |
| 9 Payments & Finance | ✅ Complete — awaiting owner approval |
| 10–11 | Not started |
| Dashboard redesign (D-059) | 🟡 In progress — ✅ R1–R10 done; audit in DASHBOARD_AUDIT.md (open items listed there) |

## 6. UI translation status (D-030)
| Locale | UI strings | Status |
|---|---|---|
| en | Source | Published |
| ar, ru, it, de, zh, es | Written by Claude (Phases 1–2) | **Final** — owner decided no external review (D-030) |

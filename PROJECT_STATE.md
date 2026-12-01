# Project State — Egypt Nilevia

> Read this file first at the start of every work session, then `ROADMAP.md` and `DECISIONS.md`.

| Field | Value |
|---|---|
| Last updated | 2026-12-01 |
| Current phase | **Phase 1 — Brand Foundation and Design System** (complete, awaiting approval) |
| Last verified checkpoint | Phase 1: build, typecheck, lint, 22 unit tests and 31 Playwright/axe tests passing (2026-12-01) |
| Next phase | Phase 2 — Database and Authentication |
| Application code | Next.js 16 app: locale routing, brand assets, design tokens, component library, header/footer, shells, design-system preview. No database yet. |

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
| Q1 | ~~Logo files~~ **Received 2026-12-01** as a 1280 px JPEG; all variants generated from it (`brand/README.md`). **Still needed: the vector original (SVG/AI/EPS/PDF)** for print, invoices and large banners. | Not blocking | Raster variants are used until the vector arrives. |
| Q2 | **BENU content rights.** Is BENU TOURS affiliated with Egypt Nilevia, or do you have written permission to reuse its excursion text and images? Can you provide an export (CSV/JSON/spreadsheet) instead of scraping? | Blocker for content import (Phase 3b) | Import only an authorized export. Without it, the 44 excursions are recreated as editable drafts from facts you confirm, with original NILEVIA copy. |
| Q3 | **Pricing and settlement currency.** Which currency do you price and charge in? Note: **PayPal does not support EGP**, so PayPal charges must be in USD, EUR or another supported currency. | Phase 4 / 9 | Each product has one base currency (default USD). EGP is supported for manual methods (bank, InstaPay, Vodafone Cash). Other currencies are display estimates only. |
| Q4 | **Instant booking vs request.** Should some products be instantly bookable against live availability, or are all bookings "request → confirm"? | Phase 4 | Supported per product: `INSTANT` or `ON_REQUEST`. Default `ON_REQUEST` until availability is managed. |
| Q5 | **Deposits.** Deposit % or fixed amount, when the balance is due, and per-method rules. | Phase 9 | Configurable per product, default full payment. |
| Q6 | **Company legal details** for invoices and footer: legal entity name, Ministry of Tourism licence number, tax registration, address, phone, WhatsApp. Are you required to issue ETA e-invoices / e-receipts? | Phase 9 (invoices), Phase 3 (footer) | Documents are issued as "booking receipts" / "pro-forma invoices" until tax requirements are confirmed. |
| Q7 | **Translations.** Who provides Arabic, Russian, Italian, German, Chinese and Spanish copy? May AI-drafted translations be stored as *Draft / Needs Review* for a human reviewer? | Phase 8 | No automatic publishing of any machine or AI text. Untranslated content is shown as missing, never silently in English. |
| Q8 | **Media.** Source and licence of the hero video and photography. | Phase 3 (hero) | Hero renders with a poster image; video is added once a licensed file exists. |
| Q9 | **Hosting, domain and email.** Preferred host / budget, the production domain, and the email-sending domain or SMTP provider. | Phase 11 (Phase 2 needs SMTP for verification emails in staging) | Docker containers on a managed platform in an EU region, Cloudflare R2 for media, transactional SMTP provider (see `DEPLOYMENT.md`). |
| Q10 | **Tours vs excursions.** Confirm: *Tours* are multi-day packages (e.g. Nile cruises, Cairo + Luxor), *Excursions* are day trips from a resort/city. | Phase 3 | One `Product` model with a `type` of `TOUR` or `EXCURSION`. |
| Q11 | **Policies.** Cancellation and refund terms, child age bands, pickup zones/hotel lists, and legal page texts (to be reviewed by your lawyer). | Phase 4 / Phase 3 legal pages | Legal pages ship as unpublished drafts. Child = 2–11, infant = 0–1, configurable. |
| Q12 | **Manual payment details:** bank account(s), InstaPay address, Vodafone Cash wallet number. | Phase 9 | Configured in the dashboard; the methods stay disabled until filled in. |
| Q13 | **Partner portal.** Is an operator/partner portal needed in the first release? | — | Deferred to after launch; the schema leaves room for it. |

## 4. Technical risks identified

1. ~~**Phase order in the brief builds the public website (Phase 2) before the database (Phase 3).**~~ The brief also forbids hardcoded/placeholder content. Building pages first would produce throwaway hardcoded pages. Resolved: database + auth now come before the public website (D-014, approved by owner 2026-12-01).
2. **Translations, media and SEO are listed late (Phases 7, 8, 10) but every earlier table and page depends on them.** Their data model and routing are built in from Phase 1–3; the later phases deliver the management UIs.
3. **PayPal and EGP** (Q3) — currency mismatch between catalogue prices and PayPal capture.
4. **Video weight** — a cinematic hero video can damage LCP. Mitigation in `ARCHITECTURE.md` §9.
5. **Arabic and Chinese full-text search** — PostgreSQL has no built-in Arabic/Chinese stemming. Mitigation: `simple` configuration + trigram index; external search engine only if needed.
6. **Content rights** (Q2) — legal risk if BENU material is reused without authorization.

## 5. Phase status

| Phase | Status |
|---|---|
| 0 Discovery & Architecture | ✅ Complete — approved 2026-12-01 |
| 1 Brand Foundation & Design System | ✅ Complete — awaiting owner approval |
| 2 Database & Authentication | Not started |
| 3–11 | Not started |

## 6. UI translation review status (D-025)
| Locale | UI strings | Status |
|---|---|---|
| en | Source | Published |
| ar, ru, it, de, zh, es | Drafted by Claude (Phase 1) | **Needs Review** by a native speaker before launch |

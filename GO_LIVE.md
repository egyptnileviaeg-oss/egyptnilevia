# Go-live checklist and release report (Phase 11)

Status on 2026-12-07. ✅ done · ⏳ waiting for the owner · 🔧 to do at launch.

## Owner inputs
| Item | Status |
|---|---|
| Domain egyptnilevia.com pointed to Hostinger, TLS certificate issued | ⏳ |
| Company details (legal name, address, phone, registration, tax) in Settings | ⏳ |
| Legal texts reviewed (privacy, terms, cookies, refunds) and marked reviewed | ⏳ |
| PayPal live client id, secret and webhook id | ⏳ |
| Manual payment details (bank, InstaPay, Vodafone Cash) | ⏳ |
| Domain mailbox for SMTP (replaces the Gmail app password) | ⏳ |
| Real photos and videos for tours, destinations and pages | ⏳ |
| Translations of the new English guides and page texts into the other six languages | ⏳ |

## Launch steps
| Step | Status |
|---|---|
| `APP_URL=https://egyptnilevia.com`, remove `SITE_NOINDEX` | 🔧 |
| Confirm HSTS header is sent (automatic with an https `APP_URL`) | 🔧 |
| SPF, DKIM and DMARC records for the mailbox | 🔧 |
| PayPal webhook registered to `/api/payments/paypal/webhook` | 🔧 |
| Daily backup cron (`scripts/backup-db.sh`) and first restore drill on Hostinger | 🔧 |
| Submit sitemap in Google Search Console (Settings → Integrations verification) | 🔧 |
| Super admin accounts all with two-step sign-in | ✅ enforced by the app |
| Install the dashboard app on staff phones (profile menu → Install app) | 🔧 |

## Quality gates (run on every pull request)
| Gate | Result |
|---|---|
| Typecheck, lint | ✅ |
| Unit and integration tests | ✅ |
| End-to-end tests (desktop and mobile Chromium), including axe WCAG 2.2 AA on public pages in 7 languages and on dashboard pages | ✅ |
| Overbooking concurrency test (parallel bookings never exceed capacity) | ✅ integration suite |
| Manual cross-browser pass: Safari iOS, Firefox, Edge, Samsung Internet | 🔧 at launch, on the real domain |

## Release report
- Public website: 7 languages, tours and excursions catalogue, booking requests and online payment, customer portal, city guides, blog, tour calendar.
- Dashboard: bookings, products, availability, customers, enquiries, support, content (homepage builder, pages, guides, blog), media, payments and finance, marketing, SEO, staff and roles, settings; installable as an app.
- Known limits: nonce-based script CSP deferred (SECURITY.md §4); broken-link checker, external error monitoring and security dashboard are later work; `effect` audit advisory accepted (build-time only).

# Security Plan — Egypt Nilevia

The platform stores customer personal data, booking and payment records, and staff accounts. Applicable frameworks to design for: **Egypt's Personal Data Protection Law (Law 151 of 2020)** and the **EU GDPR** (European travellers), plus PayPal's merchant requirements. Card data never touches our servers (PayPal-hosted), which keeps PCI DSS scope at SAQ-A level. Legal interpretation is for the owner's counsel; this plan covers the technical controls.

## 1. Threat model (summary)
| Asset | Main threats | Key controls |
|---|---|---|
| Staff accounts | Credential stuffing, phishing, privilege escalation | Mandatory TOTP 2FA, rate limits, lockout with backoff, RBAC at service level, audit log, session revocation |
| Customer data | IDOR (reading another customer's booking), data leakage | All customer queries scoped by `customerId`; references are non-sequential; 404 (not 403) on foreign records; tests per route |
| Bookings / inventory | Overbooking races, price tampering | Atomic seat reservation + DB CHECK (D-010); server-side price recomputation; client amounts ignored |
| Payments | Forged "payment success", webhook spoofing, replay | Only verified PayPal capture / signature-verified webhooks change state; idempotency on capture ID and webhook event ID; manual payments require staff with `payment:verify` |
| File uploads | Malware, script upload, oversized files, path traversal | Presigned uploads to quarantine prefix, magic-byte validation, size/dimension limits, re-encoding images, random storage keys, proof-of-payment in a private bucket served via short-lived signed URLs |
| Content (CMS) | Stored XSS via rich text / SEO fields | Tiptap JSON rendered with node/mark allow-list; all other text escaped by React; JSON-LD serialised safely; strict CSP |
| Secrets | Leakage via client bundle, logs, repo | Environment variables only; `server-only` imports; secret scanning in CI; never logged |

## 2. Authentication
Implemented in Phase 2 (`src/server/modules/auth/`), covered by integration and E2E tests.
- Better Auth 1.7 (D-004). Passwords hashed with scrypt, length 10–128, and checked against Have I Been Pwned with the k-anonymity range API (only a 5-character hash prefix leaves the server; `AUTH_CHECK_BREACHED_PASSWORDS`).
- Email verification is required before a customer can sign in; signing in unverified re-sends the link. Links expire after 24 hours; password-reset links after 1 hour and sign the user out everywhere.
- No account enumeration: sign-up for an existing email and reset requests for unknown emails give the same answer as success. Staff emails on the customer sign-in behave like unknown emails.
- Sessions: database-backed, cookie prefix `nlv` (`__Secure-nlv.*` when served over HTTPS), `HttpOnly`, `SameSite=Lax`. **Fixed lifetimes (D-031):** 30 days for customers, 12 hours for staff, enforced in the database hook and again on every dashboard request. Customers see their signed-in devices and can sign out one or all others; tokens never reach the page (revocation by session id). Suspending a staff member deletes all their sessions; suspended or deleted accounts can never get a session.
- Staff: invitation-only (SHA-256-hashed single-use token, 72 h expiry, atomically claimed), **TOTP 2FA required before any dashboard page opens**, 10 single-use backup codes, a code at every sign-in (no trusted devices). The first Super Administrator is created with `npm run staff:create-super-admin`.
- Rate limits (per IP and per email, stored in `rate_limit_bucket`, atomic under concurrency): sign-in 8 per 5 min, sign-up 5 per hour, password reset 5 per hour, two-factor 8 per 5 min, invitation acceptance 10 per hour, staff invitations 30 per hour. Better Auth's own limiter covers direct calls to `/api/auth/*`.
- Account lockout: 10 failed sign-ins for one email within 15 minutes block further attempts; the 2FA plugin locks after 10 wrong codes for 15 minutes.
- Login history (`login_event`) records every password and second-factor attempt with result, reason, IP and user agent; staff can review it under Staff & Access → Login history.

## 3. Authorization (RBAC)
Permission keys `resource:action`. Actions: `view, create, edit, delete, publish, unpublish, approve, export, manage` (+ domain-specific such as `booking:confirm`, `booking:cancel`, `payment:verify`, `payment:refund`). Enforced inside service functions (`authorize()`), so every server action, route handler and job path is covered. Default roles (all editable except Super Administrator):

| Role | Default permissions (summary) |
|---|---|
| Super Administrator | `*` (all), manages other admins |
| Administrator | All except managing Super Administrators and system security settings |
| Operations Manager | Bookings (all), availability, departures, enquiries, customers (view/edit), reports (view/export) |
| Booking Manager | Bookings view/create/edit/confirm/cancel/notes/export, enquiries, customers view |
| Tour Manager | Products, destinations, categories, availability, pricing, options, product reviews moderation |
| Content Manager | Pages, homepage, navigation, blog, FAQs, testimonials, reels, media, translations (publish) |
| Marketing Manager | Coupons, featured content, newsletter, campaigns, banners, SEO |
| Finance Manager | Payments view/verify/refund, payment methods config, finance reports/export, bookings view |
| Accountant | Payments view/export, finance reports, bookings view (no verify/refund) |
| Customer Support | Customers view, enquiries/support (reply, assign), bookings view + notes |
| Sales Agent | Bookings create (dashboard) + view own, enquiries convert, customers view/create |
| Read-only Staff | `*:view` on non-sensitive modules (no finance, no staff, no settings) |

Rules (implemented and tested in Phase 2): no one can grant permissions or roles they do not hold; the last active Super Administrator cannot be suspended or lose the role; staff cannot suspend themselves; every invitation, role change, suspension and reactivation is written to the audit log. `authorize()` also refuses any staff member without 2FA.

## 4. Input, output and request safety
- Zod validation on every server action/route handler input; the same schemas drive client forms.
- Prisma parameterised queries; raw SQL only via tagged templates (`$queryRaw`), never string concatenation.
- CSRF: server actions have built-in origin checks; custom route handlers that mutate state verify `Origin`/`Host` and require `SameSite` cookies; webhooks are authenticated by signature instead.
- Rate limiting (per IP + per account) on: login, register, password reset, track-booking, contact/tailor-made/newsletter forms, uploads, coupon checks. Honeypot fields on public forms; Cloudflare Turnstile added if abuse appears.
- Security headers via `proxy.ts` / Next config: `Content-Security-Policy` (nonce-based scripts, `frame-ancestors 'none'`, PayPal domains allow-listed only on payment pages), `Strict-Transport-Security` (preload after launch), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic/geolocation off), `Cross-Origin-Opener-Policy: same-origin`.
- As built in Phase 3: contact, tailor-made, newsletter and track-booking forms validate with Zod on the server, use a hidden honeypot field and per-IP/per-email rate limits; staff notification emails never include the visitor's message text; newsletter tokens are random, stored only as hashes, and act only on a button press (D-039); track-booking answers the same way whether the reference or the email is wrong.
- As built in Phase 4: bookings are validated with Zod and priced entirely on the server (client amounts are never read); a honeypot field and 10 booking attempts per hour per IP and per email; seats and coupon uses are taken with conditional updates inside one transaction (no overbooking, no coupon over-use); staff actions (confirm, cancel, notes) check `booking:*` permissions and are written to the audit log; the availability API returns only published products and caps the date range.
- As built in Phase 5: every customer query filters by the session's user id; a booking or support request that is not the customer's own answers with a real 404 (checked in `proxy.ts` before rendering, and again in the page). Notification links are stored as account paths and only `/customer/…` paths are followed. Support messages (20 per hour), reviews (10 per hour), data export (5 per hour) and password changes (5 per 15 minutes) are rate-limited. Changing the password signs out other devices. Two-step sign-in for customers is optional (TOTP with 10 backup codes, same lockout as staff). The data export leaves out password hashes, sessions, two-factor secrets, staff notes and audit entries. Staff support actions require `support:view` / `support:reply` and are audited.
- As built in Phase 6: every dashboard service checks its permission with `authorize()` and is covered by an allowed-role and a denied-role test; pages check the same permission. Changes are audited. Custom roles cannot hold permissions their creator lacks, and a role in use cannot be deleted. Bookings for `booking:view_own` roles are filtered to their own assignments everywhere, including exports. CSV exports prefix cells starting with `= + - @`, tab or carriage return with `'` so spreadsheets do not run them as formulas. Uploads: same-origin check, staff session, 120 per 10 minutes, size cap before reading, decoded by sharp (type and dimensions from the file itself, not its name), metadata stripped, stored under generated names; storage keys are checked so they cannot leave `MEDIA_ROOT`.
- As built in Phase 10 (D-066): every response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, a `Permissions-Policy` that turns off camera, microphone and geolocation, and a `Content-Security-Policy` with `frame-ancestors 'self'; base-uri 'self'; object-src 'none'` (plus `upgrade-insecure-requests`); `Strict-Transport-Security` (one year, subdomains) is sent when `APP_URL` is https. A nonce-based `script-src` is **not** enabled: the site prerenders shared page shells (Partial Prerendering, `cacheComponents`), and a per-request nonce would force every page to render dynamically. This is a documented deviation from the Phase 10 exit criterion; the inputs that could inject script are covered instead by React escaping, no `dangerouslySetInnerHTML` with user content, sanitised rich text and validated links.
- As built 2026-12-22 (D-073): rate limits read the visitor's address from the entry our own proxy added when `TRUSTED_PROXY_HOPS` is set (System health shows the value); `/api/auth/*` gets the same checked address. `/api/mcp` accepts at most 10 calls and 32 KB per request and 60 requests a minute per address. Booking lookups are also limited per reference. `Cross-Origin-Opener-Policy: same-origin-allow-popups` is sent on every response.
- Dependency audit 2026-12-22 (`npm audit`): 0 findings. `effect`, used only by the Prisma CLI, is overridden to a patched 3.22.x.
- Errors: customers see generic messages with a support reference ID; details go to logs/monitoring only.

## 5. Data protection
- Data minimisation: passport numbers and dates of birth collected only if a product requires them; encrypted at the application level (AES-256-GCM, key from env/KMS) when stored.
- TLS everywhere; database and storage encrypted at rest (provider-managed).
- Retention: enquiries without conversion purged/anonymised after 24 months; logs 90 days; bookings and payments kept per accounting law (to confirm with owner, Q6).
- Data subject rights: customer self-service export and deletion request (deletion anonymises personal data while keeping financial records).
- Cookie consent: only strictly necessary cookies by default; analytics only after consent and preferably privacy-friendly/self-hosted.
- Proof-of-payment files: private bucket, signed URLs (≤ 5 minutes), access audited.

## 6. Payments security
- PayPal credentials (`PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`) only in server environment variables; sandbox vs live by `PAYPAL_ENV`.
- Webhook verification via PayPal's verify-webhook-signature API; events stored in `WebhookEvent` and processed once.
- Amount and currency in the capture are compared with the booking's outstanding balance; mismatches go to a finance review queue.
- Refunds require `payment:refund`, re-authentication and are audited.
- Production never contains a "simulate payment" path; test helpers exist only behind `NODE_ENV=test`.

## 7. PWA and caching safety
As built in Phase 10 (D-066): only the dashboard is installable (`/dashboard.webmanifest`, linked from the dashboard layout only; the public website has no manifest or service worker). `public/dashboard-sw.js` is registered with scope `/dashboard`, caches only the static offline page and two icons, and answers dashboard page navigations from the network, falling back to the offline page when there is no connection. It never caches API responses, server action responses or dashboard HTML, so nothing personal stays on the device after sign-out. The worker file is served with `Cache-Control: no-cache`; a waiting update shows a Reload prompt.

## 8. Supply chain and code
- Minimal dependencies; lockfile committed; `npm audit` + Dependabot/Renovate; GitHub secret scanning and CodeQL on the repository.
- Branch protection on `main`: PR review + green CI required.
- Admin-only features (backups, cache purge, maintenance mode) require `settings:manage` and re-authentication.

## 9. Operations
- Backups: Hostinger's daily MySQL backups plus a daily `mysqldump` to separate storage (to be confirmed against the Hostinger plan in Phase 11); previously planned: managed PostgreSQL with point-in-time recovery (≥ 7 days) + daily logical dump to a separate bucket (encrypted, 30-day retention); object storage versioning on media. Quarterly restore drill, documented in `DEPLOYMENT.md`.
- Monitoring: error tracking with PII scrubbing, uptime checks, alert on failed jobs, webhook failures and repeated login failures.
- Security dashboard (Phase 10): recent failed logins, active staff sessions, 2FA coverage, role changes, webhook failures, dependency alerts, backup status.
- Incident response: contacts, severity levels and data-breach notification duties documented before launch (Phase 11).

## 10. Reporting a vulnerability
Until a public policy exists, report security issues privately to the project owner; do not open public GitHub issues for vulnerabilities.

# Dashboard redesign audit (R10, 2026-12-02)

Owner brief: complete admin dashboard UI/UX redesign (D-059). This records what was checked and what is still open.

## How it was checked
- An automated browser test (`tests/e2e/staff.spec.ts`) signs in as a new super admin and opens **every page in the sidebar (46)** plus one **detail page each** for bookings, tours, destinations, customers, enquiries, support and website pages. For each page it checks: the page answers without error, it has exactly one main heading, it passes the WCAG 2.2 AA axe rules on desktop, and on a 390 px phone there is no sideways page scroll.
- It also opens the product row menu, creates a coupon through the form, and runs through invitations, 2FA, staff and settings.
- Server rules are covered by integration tests: permissions are refused for the wrong role, every change is audited, money stays Decimal.
- Results on 2026-12-02: lint clean, typecheck clean, 66 unit, 103 integration, 244 browser tests passed (6 skipped by design for the mobile project).

## Fixed during the audit
- Wide tables pushed the whole page sideways on phones on 8 pages (a screen-reader-only column label escaped the table's scroll box). Table boxes are now positioned, so only the table scrolls.
- Analytics breakdown tables were scrollable without keyboard access; they are now focusable labelled regions.

## Done (real data, server permission checks, audit log)
Shell (sidebar groups, collapse remembered, phone drawer, breadcrumbs, Create menu, user menu) · Overview with clickable cards · Analytics · Reports · Tours and excursions (row menu: edit, view, duplicate, publish, feature, featured order, archive) · Bookings (filters, export, bulk assign, notes, print, cancel) · Destinations (row menu, order) · Enquiries and support (filters, search, status actions) · Articles (publish, take offline, delete) · Ordered content lists · Media library (folders, crop, rotate, focal point, trash and restore, usage check) · Payments and refunds · Coupons · Newsletter · Staff, roles, invitations, activity and logins · Settings incl. System health.

## Not built yet (kept off the menus, no placeholder buttons)
Global search · notification centre · dashboard language switch (dashboard is English, D-033) · account settings page · Seasonal Pricing page (dated price tiers already exist per product) · automatic discounts · newsletter sending (export to an email service) · image presets, AVIF and file replace · SEO, security and SMTP settings pages · table column visibility and page size · drag-and-drop ordering (move earlier or later buttons instead).

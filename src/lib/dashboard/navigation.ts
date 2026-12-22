/**
 * Dashboard navigation registry (ARCHITECTURE.md §4). Each entry declares the permission needed to see it.
 * The same permission is enforced on the server for the route and its actions (Phase 2+); hiding
 * an item here is a convenience, never the protection.
 * Labels are English until dashboard translations land in Phase 8.
 * `ready` marks sections that exist; the live sidebar shows only those (no links to unbuilt pages).
 */
export type DashboardNavItem = { label: string; href: string; permission: string; ready?: boolean };
/** `icon` names a Lucide icon mapped in DashboardNavList (kept as a string so the registry stays serialisable). */
export type DashboardNavGroup = { label: string; icon: string; items: DashboardNavItem[] };

const d = (path: string) => `/dashboard${path}`;

export const dashboardNav: DashboardNavGroup[] = [
  {
    label: "Overview",
    icon: "overview",
    items: [
      { label: "Overview", href: d(""), permission: "dashboard:view", ready: true },
      { label: "Analytics", href: d("/analytics"), permission: "report:view", ready: true },
      {
        label: "Website Analytics & Content Views",
        href: d("/website-analytics"),
        permission: "analytics:view",
        ready: true,
      },
      { label: "Reports", href: d("/reports"), permission: "report:view", ready: true },
      { label: "Activity Feed", href: d("/activity"), permission: "audit:view" },
    ],
  },
  {
    label: "Bookings",
    icon: "bookings",
    items: [
      { label: "All Bookings", href: d("/bookings"), permission: "booking:view", ready: true },
      { label: "New Booking", href: d("/bookings/new"), permission: "booking:create", ready: true },
      { label: "Booking Calendar", href: d("/bookings/calendar"), permission: "booking:view" },
      {
        label: "Upcoming Departures",
        href: d("/bookings/departures"),
        permission: "booking:view",
        ready: true,
      },
      {
        label: "Pending Confirmations",
        href: d("/bookings?status=PENDING"),
        permission: "booking:confirm",
        ready: true,
      },
      {
        label: "Cancelled Bookings",
        href: d("/bookings?status=CANCELLED"),
        permission: "booking:view",
        ready: true,
      },
      { label: "Booking Requests", href: d("/bookings/requests"), permission: "booking:view" },
    ],
  },
  {
    label: "Tours & Excursions",
    icon: "tours",
    items: [
      { label: "All Tours", href: d("/products?type=tour"), permission: "product:view", ready: true },
      { label: "Add New Tour", href: d("/products/new"), permission: "product:create", ready: true },
      { label: "Tour Categories", href: d("/categories"), permission: "product:view", ready: true },
      { label: "Excursions", href: d("/products?type=excursion"), permission: "product:view", ready: true },
      { label: "Nile Cruises", href: d("/cruises"), permission: "product:view", ready: true },
      { label: "Destinations", href: d("/destinations"), permission: "destination:view", ready: true },
      { label: "Tour Availability", href: d("/availability"), permission: "availability:view", ready: true },
      { label: "Seasonal Pricing", href: d("/pricing"), permission: "product:edit" },
      { label: "Tour Options & Extras", href: d("/options"), permission: "product:edit" },
      { label: "Tour Reviews", href: d("/reviews"), permission: "review:view", ready: true },
    ],
  },
  {
    label: "Customers",
    icon: "customers",
    items: [
      { label: "All Customers", href: d("/customers"), permission: "customer:view", ready: true },
      { label: "Customer Enquiries", href: d("/enquiries"), permission: "enquiry:view", ready: true },
      { label: "Reviews & Ratings", href: d("/reviews/moderation"), permission: "review:approve" },
      { label: "Saved Experiences", href: d("/customers/favorites"), permission: "customer:view" },
      { label: "Customer Support", href: d("/support"), permission: "support:view", ready: true },
    ],
  },
  {
    label: "Travel Guides",
    icon: "guides",
    items: [
      { label: "City Guides", href: d("/content/guides"), permission: "content:view", ready: true },
      { label: "Add New Guide", href: d("/content/guides?new=1"), permission: "content:edit", ready: true },
    ],
  },
  {
    label: "Content Management",
    icon: "content",
    items: [
      { label: "Homepage Builder", href: d("/content/homepage"), permission: "content:view", ready: true },
      { label: "Tours Mega Menu", href: d("/content/mega-menu"), permission: "content:view", ready: true },
      { label: "Website Pages", href: d("/content/pages"), permission: "content:view", ready: true },
      { label: "Navigation Menus", href: d("/content/navigation"), permission: "content:view", ready: true },
      { label: "Blogs", href: d("/content/articles"), permission: "content:view", ready: true },
      {
        label: "Blog Categories",
        href: d("/content/article-categories"),
        permission: "content:view",
        ready: true,
      },
      { label: "Blog Tags", href: d("/content/tags"), permission: "content:view", ready: true },
      { label: "Authors", href: d("/content/authors"), permission: "content:view", ready: true },
      { label: "Testimonials", href: d("/content/testimonials"), permission: "content:view", ready: true },
      { label: "FAQs", href: d("/content/faqs"), permission: "content:view", ready: true },
      { label: "Reels & Videos", href: d("/content/reels"), permission: "content:view", ready: true },
      {
        label: "Transfer Categories",
        href: d("/content/transfer-categories"),
        permission: "content:view",
        ready: true,
      },
      {
        label: "Transfer Vehicles",
        href: d("/content/transfer-vehicles"),
        permission: "content:view",
        ready: true,
      },
      {
        label: "Transfer Types",
        href: d("/content/transfer-types"),
        permission: "content:view",
        ready: true,
      },
      { label: "Transfers", href: d("/content/transfer-services"), permission: "content:view", ready: true },
      { label: "Tour guides", href: d("/content/tour-guides"), permission: "content:view", ready: true },
    ],
  },
  {
    label: "Media",
    icon: "media",
    items: [
      { label: "Media Library", href: d("/media"), permission: "media:view", ready: true },
      { label: "Video Library", href: d("/media/videos"), permission: "media:view", ready: true },
      { label: "Trash", href: d("/media/trash"), permission: "media:delete", ready: true },
    ],
  },
  {
    label: "Payments & Finance",
    icon: "payments",
    items: [
      { label: "Payment Overview", href: d("/payments"), permission: "payment:view", ready: true },
      {
        label: "Payment Verification",
        href: d("/payments/verification"),
        permission: "payment:verify",
        ready: true,
      },
      { label: "Refunds", href: d("/payments/refunds"), permission: "payment:view", ready: true },
      {
        label: "Outstanding Balances",
        href: d("/payments/outstanding"),
        permission: "payment:view",
        ready: true,
      },
      { label: "Revenue Reports", href: d("/payments/revenue"), permission: "finance:view", ready: true },
    ],
  },
  {
    label: "Marketing",
    icon: "marketing",
    items: [
      { label: "Coupons", href: d("/marketing/coupons"), permission: "marketing:view", ready: true },
      { label: "Featured Tours", href: d("/marketing/featured"), permission: "marketing:edit" },
      { label: "Newsletter", href: d("/marketing/newsletter"), permission: "marketing:view", ready: true },
      {
        label: "Promotional Banners",
        href: d("/marketing/banners"),
        permission: "marketing:view",
        ready: true,
      },
    ],
  },
  {
    label: "SEO",
    icon: "seo",
    items: [
      { label: "SEO Overview", href: d("/seo"), permission: "seo:view", ready: true },
      { label: "Redirect Manager", href: d("/seo/redirects"), permission: "seo:view", ready: true },
      { label: "Broken Links", href: d("/seo/links"), permission: "seo:view" },
    ],
  },
  {
    label: "Staff & Access",
    icon: "staff",
    items: [
      { label: "Staff Members", href: d("/staff"), permission: "staff:view", ready: true },
      { label: "Roles & Permissions", href: d("/staff/roles"), permission: "role:manage", ready: true },
      { label: "Invitations", href: d("/staff/invitations"), permission: "staff:create", ready: true },
      { label: "Activity Logs", href: d("/staff/activity"), permission: "audit:view", ready: true },
      { label: "Login History", href: d("/staff/logins"), permission: "audit:view", ready: true },
    ],
  },
  {
    label: "Settings",
    icon: "settings",
    items: [
      { label: "General Settings", href: d("/settings"), permission: "settings:manage", ready: true },
      {
        label: "Languages & Translations",
        href: d("/settings/translations"),
        permission: "translation:view",
        ready: true,
      },
      {
        label: "Payment Configuration",
        href: d("/settings/payments"),
        permission: "settings:manage",
        ready: true,
      },
      {
        label: "Integrations",
        href: d("/settings/integrations"),
        permission: "settings:manage",
        ready: true,
      },
      { label: "Email Templates", href: d("/settings/emails"), permission: "translation:view", ready: true },
      { label: "System Health", href: d("/settings/health"), permission: "settings:manage", ready: true },
    ],
  },
];

/** Returns only the groups/items the user may see. `*` grants everything. */
export function visibleDashboardNav(permissions: ReadonlySet<string>): DashboardNavGroup[] {
  const can = (p: string) => permissions.has("*") || permissions.has(p);
  return dashboardNav
    .map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) }))
    .filter((g) => g.items.length > 0);
}

/** The sidebar actually rendered in the dashboard: permitted and already built. */
export function liveDashboardNav(permissions: ReadonlySet<string>): DashboardNavGroup[] {
  return visibleDashboardNav(permissions)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.ready) }))
    .filter((g) => g.items.length > 0);
}

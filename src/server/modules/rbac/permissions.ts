/**
 * Permission catalogue (SECURITY.md §3). Keys are `resource:action`; `*` grants everything.
 * Pure data, safe to import anywhere (dashboard navigation uses the same keys).
 */
export const PERMISSION_CATALOGUE = {
  dashboard: ["view"],
  report: ["view", "export"],
  analytics: ["view"],
  audit: ["view"],
  booking: ["view", "create", "edit", "confirm", "cancel", "notes", "export", "view_own"],
  availability: ["view", "edit"],
  product: ["view", "create", "edit", "delete", "publish"],
  destination: ["view", "create", "edit", "delete", "publish"],
  review: ["view", "approve"],
  customer: ["view", "create", "edit", "export"],
  enquiry: ["view", "edit", "assign", "convert"],
  support: ["view", "reply", "assign"],
  content: ["view", "edit", "publish"],
  media: ["view", "create", "edit", "delete"],
  translation: ["view", "edit", "publish"],
  payment: ["view", "verify", "refund", "export"],
  finance: ["view", "export"],
  marketing: ["view", "edit", "publish"],
  seo: ["view", "edit"],
  staff: ["view", "create", "edit", "suspend"],
  role: ["manage"],
  settings: ["manage"],
  security: ["manage"],
} as const;

type Catalogue = typeof PERMISSION_CATALOGUE;
export type Permission = { [R in keyof Catalogue]: `${R}:${Catalogue[R][number]}` }[keyof Catalogue];
export type PermissionGrant = Permission | "*";

export const ALL_PERMISSIONS: readonly Permission[] = Object.entries(PERMISSION_CATALOGUE).flatMap(
  ([resource, actions]) => actions.map((a) => `${resource}:${a}` as Permission),
);
const known = new Set<string>(ALL_PERMISSIONS);

export function isPermission(value: string): value is Permission {
  return known.has(value);
}

/** Modules hidden from Read-only Staff (SECURITY.md §3: no finance, staff or settings). */
const SENSITIVE_RESOURCES = new Set(["payment", "finance", "staff", "role", "settings", "security", "audit"]);

export function hasPermission(granted: ReadonlySet<string>, permission: Permission): boolean {
  return granted.has("*") || granted.has(permission);
}

const all = (resource: keyof Catalogue) =>
  PERMISSION_CATALOGUE[resource].map((a) => `${resource}:${a}` as Permission);

/** Default system roles. Their permissions are editable in the dashboard; Super Administrator is fixed. */
export const SYSTEM_ROLES: ReadonlyArray<{
  key: string;
  name: string;
  description: string;
  permissions: readonly PermissionGrant[];
}> = [
  {
    key: "super_admin",
    name: "Super Administrator",
    description: "Full access, including managing other administrators and security settings.",
    permissions: ["*"],
  },
  {
    key: "admin",
    name: "Administrator",
    description: "Everything except managing Super Administrators and system security settings.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "security:manage"),
  },
  {
    key: "operations_manager",
    name: "Operations Manager",
    description: "Bookings, availability, departures, enquiries and customers; reports.",
    permissions: [
      "dashboard:view",
      ...all("booking"),
      ...all("availability"),
      ...all("enquiry"),
      "customer:view",
      "customer:edit",
      "report:view",
      "report:export",
      "product:view",
    ],
  },
  {
    key: "booking_manager",
    name: "Booking Manager",
    description: "Create, confirm, edit and cancel bookings; enquiries; view customers.",
    permissions: [
      "dashboard:view",
      "booking:view",
      "booking:create",
      "booking:edit",
      "booking:confirm",
      "booking:cancel",
      "booking:notes",
      "booking:export",
      ...all("enquiry"),
      "customer:view",
      "product:view",
      "availability:view",
    ],
  },
  {
    key: "tour_manager",
    name: "Tour Manager",
    description: "Products, destinations, categories, availability, pricing, options and review moderation.",
    permissions: [
      "dashboard:view",
      ...all("product"),
      ...all("destination"),
      ...all("availability"),
      ...all("review"),
      "media:view",
      "media:create",
    ],
  },
  {
    key: "content_manager",
    name: "Content Manager",
    description: "Pages, homepage, navigation, blog, FAQs, testimonials, reels, media and translations.",
    permissions: ["dashboard:view", ...all("content"), ...all("media"), ...all("translation")],
  },
  {
    key: "marketing_manager",
    name: "Marketing Manager",
    description: "Coupons, featured content, newsletter, campaigns, banners, SEO and website analytics.",
    permissions: ["dashboard:view", ...all("marketing"), ...all("seo"), "analytics:view", "product:view", "media:view"],
  },
  {
    key: "finance_manager",
    name: "Finance Manager",
    description: "Payments (view, verify, refund), payment reports and exports; view bookings.",
    permissions: ["dashboard:view", ...all("payment"), ...all("finance"), "booking:view"],
  },
  {
    key: "accountant",
    name: "Accountant",
    description: "View and export payments and finance reports; view bookings. No verification or refunds.",
    permissions: ["dashboard:view", "payment:view", "payment:export", ...all("finance"), "booking:view"],
  },
  {
    key: "customer_support",
    name: "Customer Support",
    description: "View customers, handle enquiries and support, view bookings and add notes.",
    permissions: [
      "dashboard:view",
      "customer:view",
      ...all("enquiry"),
      ...all("support"),
      "booking:view",
      "booking:notes",
    ],
  },
  {
    key: "sales_agent",
    name: "Sales Agent",
    description: "Create bookings from the dashboard and view own bookings; convert enquiries; customers.",
    permissions: [
      "dashboard:view",
      "booking:create",
      "booking:view_own",
      "enquiry:view",
      "enquiry:convert",
      "customer:view",
      "customer:create",
      "product:view",
      "availability:view",
    ],
  },
  {
    key: "read_only",
    name: "Read-only Staff",
    description: "View non-sensitive modules only (no finance, staff or settings).",
    permissions: ALL_PERMISSIONS.filter(
      (p) => p.endsWith(":view") && !SENSITIVE_RESOURCES.has(p.split(":")[0]),
    ),
  },
];

export const SUPER_ADMIN_ROLE_KEY = "super_admin";

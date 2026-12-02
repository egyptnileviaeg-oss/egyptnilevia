import type { Permission } from "@/server/modules/rbac/permissions";

/** Shortcuts shown in the header's Create menu and as tiles on the Overview page. */
export const QUICK_ACTIONS: { label: string; href: string; permission: Permission; icon: string }[] = [
  { label: "New booking", href: "/dashboard/bookings/new", permission: "booking:create", icon: "booking" },
  {
    label: "New tour or excursion",
    href: "/dashboard/products/new",
    permission: "product:create",
    icon: "tour",
  },
  { label: "Upload media", href: "/dashboard/media", permission: "media:create", icon: "media" },
  {
    label: "Invite staff member",
    href: "/dashboard/staff/invitations",
    permission: "staff:create",
    icon: "staff",
  },
];

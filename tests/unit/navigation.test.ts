import { describe, expect, it } from "vitest";
import { pageWindow } from "@/components/ui/Navigation";
import { dashboardNav, visibleDashboardNav } from "@/lib/dashboard/navigation";

describe("pagination window", () => {
  it("shows first, last and neighbours with gaps", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(3, 9)).toEqual([1, 2, 3, 4, "…", 9]);
    expect(pageWindow(9, 9)).toEqual([1, "…", 8, 9]);
    expect(pageWindow(5, 9)).toEqual([1, "…", 4, 5, 6, "…", 9]);
  });
});

describe("dashboard navigation filtering", () => {
  it("shows nothing without permissions", () => {
    expect(visibleDashboardNav(new Set())).toEqual([]);
  });
  it("shows everything for the wildcard", () => {
    expect(visibleDashboardNav(new Set(["*"]))).toEqual(dashboardNav);
  });
  it("hides finance and staff from a booking manager", () => {
    const groups = visibleDashboardNav(new Set(["dashboard:view", "booking:view", "booking:confirm"])).map(
      (g) => g.label,
    );
    expect(groups).toContain("Bookings");
    expect(groups).not.toContain("Payments & Finance");
    expect(groups).not.toContain("Staff & Access");
  });
  it("uses resource:action permission keys and unique hrefs", () => {
    const items = dashboardNav.flatMap((g) => g.items);
    for (const i of items) expect(i.permission).toMatch(/^[a-z]+:[a-z]+$/);
    expect(new Set(items.map((i) => i.href)).size).toBe(items.length);
  });
});

describe("live dashboard navigation", () => {
  it("only links to sections that exist", async () => {
    const { liveDashboardNav } = await import("@/lib/dashboard/navigation");
    const hrefs = liveDashboardNav(new Set(["*"])).flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toEqual([
      "/dashboard",
      "/dashboard/analytics",
      "/dashboard/website-analytics",
      "/dashboard/reports",
      "/dashboard/bookings",
      "/dashboard/bookings/new",
      "/dashboard/bookings/departures",
      "/dashboard/bookings?status=PENDING",
      "/dashboard/bookings?status=CANCELLED",
      "/dashboard/products?type=tour",
      "/dashboard/products/new",
      "/dashboard/categories",
      "/dashboard/products?type=excursion",
      "/dashboard/cruises",
      "/dashboard/destinations",
      "/dashboard/availability",
      "/dashboard/reviews",
      "/dashboard/customers",
      "/dashboard/enquiries",
      "/dashboard/support",
      "/dashboard/content/guides",
      "/dashboard/content/guides?new=1",
      "/dashboard/content/homepage",
      "/dashboard/content/mega-menu",
      "/dashboard/content/pages",
      "/dashboard/content/navigation",
      "/dashboard/content/articles",
      "/dashboard/content/article-categories",
      "/dashboard/content/tags",
      "/dashboard/content/authors",
      "/dashboard/content/testimonials",
      "/dashboard/content/faqs",
      "/dashboard/content/reels",
      "/dashboard/content/transfer-categories",
      "/dashboard/content/transfer-vehicles",
      "/dashboard/content/transfer-types",
      "/dashboard/content/transfer-services",
      "/dashboard/content/tour-guides",
      "/dashboard/media",
      "/dashboard/media/videos",
      "/dashboard/media/trash",
      "/dashboard/payments",
      "/dashboard/payments/verification",
      "/dashboard/payments/refunds",
      "/dashboard/payments/outstanding",
      "/dashboard/payments/revenue",
      "/dashboard/marketing/coupons",
      "/dashboard/marketing/newsletter",
      "/dashboard/marketing/banners",
      "/dashboard/seo",
      "/dashboard/seo/redirects",
      "/dashboard/staff",
      "/dashboard/staff/roles",
      "/dashboard/staff/invitations",
      "/dashboard/staff/activity",
      "/dashboard/staff/logins",
      "/dashboard/settings",
      "/dashboard/settings/translations",
      "/dashboard/settings/payments",
      "/dashboard/settings/integrations",
      "/dashboard/settings/emails",
      "/dashboard/settings/health",
    ]);
    // Every live link has a page behind it.
    const { existsSync } = await import("node:fs");
    for (const href of hrefs) {
      const path = href.split("?")[0].replace(/^\/dashboard/, "");
      expect(existsSync(`src/app/dashboard/(app)${path}/page.tsx`), href).toBe(true);
    }
  });
  it("uses permission keys from the RBAC catalogue", async () => {
    const { isPermission } = await import("@/server/modules/rbac/permissions");
    for (const item of dashboardNav.flatMap((g) => g.items))
      expect(isPermission(item.permission), item.permission).toBe(true);
  });
});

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

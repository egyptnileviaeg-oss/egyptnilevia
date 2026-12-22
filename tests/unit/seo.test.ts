import { describe, expect, it } from "vitest";
import { fitTitle, joinDescription, pagedMeta, withPlace } from "@/lib/seo";

describe("search titles and descriptions (D-076)", () => {
  it("drops the site name only when the title would be cut", () => {
    expect(fitTitle("Dune Buggy Safari, Hurghada", "Egypt Nilevia")).toBe("Dune Buggy Safari, Hurghada");
    const long = "Middle Egypt, Luxor and Nile Cruise from Cairo, 6 Days";
    expect(fitTitle(long, "Egypt Nilevia")).toEqual({ absolute: long });
  });

  it("adds the place once, also when a language changes its ending", () => {
    expect(withPlace("Dune Buggy Desert Safari", "Hurghada")).toBe("Dune Buggy Desert Safari, Hurghada");
    expect(withPlace("Luxor Day Trip from Hurghada", "Hurghada")).toBe("Luxor Day Trip from Hurghada");
    expect(withPlace("Поездка в Луксор из Хургады", "Хургада")).toBe("Поездка в Луксор из Хургады");
    expect(withPlace("Journée au Caire", "Le Caire")).toBe("Journée au Caire");
    expect(withPlace("Anything", null)).toBe("Anything");
  });

  it("joins whole sentences within the limit", () => {
    expect(joinDescription(["A quiet day", null, "Duration: 8 hours."])).toBe(
      "A quiet day. Duration: 8 hours.",
    );
    const long = "x".repeat(150);
    expect(joinDescription([long, "Duration: 8 hours."])).toBe(`${long}.`);
    expect(joinDescription(["红海浮潜一日游", "时长：8 小时。"])).toBe("红海浮潜一日游。时长：8 小时。");
    expect(joinDescription([null, ""])).toBeUndefined();
  });

  it("gives later list pages their own canonical, and leaves filtered lists on the plain one", () => {
    const meta = { title: "Egypt Tours", alternates: { canonical: "/en/tours" } };
    const o = { locale: "en" as const, path: "/tours", label: "page 2" };
    expect(pagedMeta(meta, { ...o, page: 2, filtered: false }).alternates).toEqual({
      canonical: "/en/tours?page=2",
    });
    expect(pagedMeta(meta, { ...o, page: 2, filtered: true })).toBe(meta);
    expect(pagedMeta(meta, { ...o, page: 1, filtered: false })).toBe(meta);
  });
});

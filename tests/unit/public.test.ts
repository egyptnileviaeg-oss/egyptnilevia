import { describe, expect, it } from "vitest";
import { richTextFromLines, richTextToPlain, safeHref } from "@/lib/content/rich-text";
import { applyCatalogueFilters, fromPrice, PAGE_SIZE } from "@/server/modules/public/catalogue";
import type { ProductCard } from "@/server/modules/public/queries";
import { normalizeText, searchContent } from "@/server/modules/public/search";

function card(over: Partial<ProductCard>): ProductCard {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    code: "NLV-X",
    type: "EXCURSION",
    slug: "x",
    title: "Untitled",
    summary: null,
    destination: null,
    destinationKeys: [],
    categoryKeys: [],
    durationMinutes: null,
    durationDays: null,
    fromPrice: null,
    currency: "USD",
    image: null,
    isFeatured: false,
    featuredOrder: null,
    publishedAt: null,
    ...over,
  };
}

const tier = (amount: string, paxType: string | null, from?: string, to?: string) => ({
  amount,
  paxType,
  validFrom: from ? new Date(from) : null,
  validTo: to ? new Date(to) : null,
});

describe("fromPrice", () => {
  const today = new Date("2026-12-01T10:00:00Z");
  it("takes the lowest adult or all-ages price valid today", () => {
    expect(fromPrice([tier("120.00", "ADULT"), tier("95.50", null), tier("40.00", "CHILD")], today)).toBe(
      "95.50",
    );
  });
  it("ignores tiers outside their validity window", () => {
    expect(
      fromPrice(
        [tier("50.00", "ADULT", "2027-01-01"), tier("80.00", "ADULT", "2026-01-01", "2026-12-01")],
        today,
      ),
    ).toBe("80.00");
    expect(fromPrice([tier("50.00", "ADULT", undefined, "2026-11-30")], today)).toBeNull();
  });
  it("is null without prices", () => {
    expect(fromPrice([], today)).toBeNull();
  });
});

describe("applyCatalogueFilters", () => {
  const cards = [
    card({
      id: "a",
      title: "Giza Pyramids",
      destinationKeys: ["cairo"],
      categoryKeys: ["culture-and-heritage"],
      durationMinutes: 240,
      fromPrice: "60.00",
      publishedAt: "2026-01-01",
    }),
    card({
      id: "b",
      title: "Luxor West Bank",
      destinationKeys: ["luxor"],
      durationMinutes: 480,
      fromPrice: "90.00",
      isFeatured: true,
      publishedAt: "2026-03-01",
    }),
    card({
      id: "c",
      title: "Giftun Snorkelling",
      destinationKeys: ["hurghada"],
      categoryKeys: ["sea-and-islands"],
      durationMinutes: 420,
      publishedAt: "2026-02-01",
    }),
    card({ id: "d", title: "Nile Journey", type: "TOUR", durationDays: 8, fromPrice: "1500.00" }),
  ];
  const ids = (r: { items: ProductCard[] }) => r.items.map((c) => c.id);

  it("keeps only the requested type", () => {
    expect(ids(applyCatalogueFilters(cards, { type: "TOUR" }))).toEqual(["d"]);
  });
  it("filters by destination, category, duration, keyword and price", () => {
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", destination: "luxor" }))).toEqual(["b"]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", category: "sea-and-islands" }))).toEqual([
      "c",
    ]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", duration: "half-day" }))).toEqual(["a"]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", q: "giza" }))).toEqual(["a"]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", minPrice: 70 }))).toEqual(["b"]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", maxPrice: 70 }))).toEqual(["a"]);
  });
  it("sorts featured first, by price (unpriced last) and by newest", () => {
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION" }))[0]).toBe("b");
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", sort: "price-asc" }))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", sort: "price-desc" }))).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(ids(applyCatalogueFilters(cards, { type: "EXCURSION", sort: "newest" }))).toEqual(["b", "c", "a"]);
  });
  it("pages results and clamps the page number", () => {
    const many = Array.from({ length: PAGE_SIZE + 3 }, (_, i) =>
      card({ id: String(i), title: `T${String(i).padStart(2, "0")}` }),
    );
    const last = applyCatalogueFilters(many, { type: "EXCURSION", page: 99 });
    expect(last.pages).toBe(2);
    expect(last.page).toBe(2);
    expect(last.items).toHaveLength(3);
  });
});

describe("rich text", () => {
  it("builds headings, paragraphs, lists and bold from lines", () => {
    const doc = richTextFromLines(["## Title", "Some **bold** text.", "- one", "- two", "After"]);
    expect(doc.content.map((b) => b.type)).toEqual(["heading", "paragraph", "bulletList", "paragraph"]);
    expect(richTextToPlain(doc)).toContain("Some bold text.");
  });
  it("only allows safe link targets", () => {
    expect(safeHref("https://example.com")).toBe("https://example.com");
    expect(safeHref("/en/tours")).toBe("/en/tours");
    expect(safeHref("mailto:hello@example.com")).toBe("mailto:hello@example.com");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
  });
});

describe("site search", () => {
  it("matches across scripts, ignoring case and accents", () => {
    expect(normalizeText("  Kôm   Ombo ")).toBe("kom ombo");
    expect(normalizeText("القاهرة")).toBe("القاهرة");
  });
  it("requires every word and ranks title matches first", () => {
    const products = [
      card({ id: "1", title: "Felucca ride", summary: "Sail the Nile at sunset in Aswan" }),
      card({ id: "2", title: "Aswan sunset sail", type: "TOUR" }),
      card({ id: "3", title: "Desert camp" }),
    ];
    const r = searchContent("aswan sunset", { products, destinations: [], articles: [] });
    expect(r.tours.map((p) => p.id)).toEqual(["2"]);
    expect(r.excursions.map((p) => p.id)).toEqual(["1"]);
    expect(r.total).toBe(2);
    expect(searchContent("   ", { products, destinations: [], articles: [] }).total).toBe(0);
  });
});

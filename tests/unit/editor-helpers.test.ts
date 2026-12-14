import { describe, expect, it } from "vitest";
import { richTextFromText, richTextToLines, richTextToPlain } from "@/lib/content/rich-text";
import { isSlug, slugify } from "@/lib/slug";

describe("slugs", () => {
  it("keeps letters of every script and drops accents", () => {
    expect(slugify("Giftun Island — Snorkelling!")).toBe("giftun-island-snorkelling");
    expect(slugify("Private Giza Pyramids and Grand Egyptian Museum Tour")).toBe(
      "private-giza-pyramids-and-grand-egyptian-museum-tour",
    );
    expect(slugify("Crème brûlée à Louxor")).toBe("creme-brulee-a-louxor");
    expect(slugify("رحلة إلى الأقصر")).toBe("رحلة-إلى-الأقصر");
    expect(slugify("Прогулка по Нилу")).toBe("прогулка-по-нилу");
    expect(slugify("Мой Каир")).toBe("мой-каир");
    expect(slugify("卢克索一日游")).toBe("卢克索一日游");
    expect(slugify("  --  ")).toBe("");
  });
  it("accepts only clean slugs", () => {
    expect(isSlug("luxor-day-trip")).toBe(true);
    expect(isSlug("رحلة-إلى-الأقصر")).toBe(true);
    for (const bad of ["Luxor", "a--b", "-a", "a b", "../etc", "a/b", ""])
      expect(isSlug(bad), bad).toBe(false);
  });
});

describe("rich text editing round trip", () => {
  it("turns plain editor text into the stored document and back", () => {
    const text =
      "## The day\n\nWe sail at **nine**.\n\n- Two reefs\n- Lunch on board\n\n### Bring\n\nA towel.";
    const doc = richTextFromText(text);
    expect(doc).not.toBeNull();
    expect(richTextToLines(doc)).toBe(text);
  });
  it("stores nothing for empty text and ignores foreign shapes", () => {
    expect(richTextFromText("  \n\n ")).toBeNull();
    expect(richTextToLines(null)).toBe("");
    expect(richTextToLines({ type: "doc" })).toBe("");
  });
  it("keeps typed HTML as plain text (rendered escaped by React)", () => {
    const doc = richTextFromText("<script>alert(1)</script>");
    expect(richTextToPlain(doc)).toBe("<script>alert(1)</script>");
    expect(JSON.stringify(doc)).toMatch(/"type":"text"/);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { fromHtml, toHtml } = await import("@/server/modules/translate/engine");

describe("translation format", () => {
  it("survives the trip through HTML unchanged", () => {
    const text =
      "## Day 1\nVisit the **Giza Pyramids** & the *Sphinx* at 08:00 (USD 150).\n\n- Hotel pickup\n- See [our tours](/en/tours)\n### Note\nA < B";
    expect(fromHtml(toHtml(text))).toBe(text);
  });
});

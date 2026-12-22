import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { animationsSettled } from "../support/settled";

/** Phase 8 exit: the main journeys load in all 7 languages, with the right language and direction. */
const LOCALES = [
  { code: "en", lang: "en", dir: "ltr" },
  { code: "ar", lang: "ar", dir: "rtl" },
  { code: "ru", lang: "ru", dir: "ltr" },
  { code: "it", lang: "it", dir: "ltr" },
  { code: "de", lang: "de", dir: "ltr" },
  { code: "zh", lang: "zh-Hans", dir: "ltr" },
  { code: "es", lang: "es", dir: "ltr" },
] as const;
const PATHS = ["", "/tours", "/excursions", "/destinations", "/contact", "/login", "/track-booking", "/faq"];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const l of LOCALES) {
  test.describe(`${l.code}: pages, language and direction`, () => {
    for (const path of PATHS) {
      test(`/${l.code}${path}`, async ({ page }) => {
        const response = await page.goto(`/${l.code}${path}`);
        expect(response?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
        await expect(page.locator("html")).toHaveAttribute("dir", l.dir);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await animationsSettled(page);
        const results = await new AxeBuilder({ page })
          .withTags(tags)
          .exclude("[data-live-announcer]")
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
      });
    }
  });
}

test("the language switcher keeps the visitor on the same page", async ({ page }) => {
  await page.goto("/en/destinations");
  const alternates = await page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((els) =>
      els.map((e) => [e.getAttribute("hreflang"), new URL(e.getAttribute("href")!).pathname]),
    );
  expect(alternates).toEqual(
    expect.arrayContaining([
      ["ar", "/ar/destinations"],
      ["zh-Hans", "/zh/destinations"],
    ]),
  );
});

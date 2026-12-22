import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { animationsSettled } from "../support/settled";

const pages = ["/en", "/ar", "/zh", "/ru", "/en/design-system", "/ar/design-system", "/en/missing-page"];

test.describe("accessibility (WCAG 2.2 AA rules)", () => {
  for (const path of pages) {
    test(`no axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await animationsSettled(page);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`);
      expect(summary).toEqual([]);
    });
  }
});

test.describe("locale routing", () => {
  test("root redirects using Accept-Language", async ({ browser }) => {
    const context = await browser.newContext({
      locale: "de-DE",
      extraHTTPHeaders: { "Accept-Language": "de-DE,de;q=0.9" },
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(/\/de$/);
    await context.close();
  });

  test("Arabic is right-to-left with Arabic lang", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("اكتشف مصر بما يفوق الخيال");
  });

  test("Chinese uses the zh-Hans language tag", async ({ page }) => {
    await page.goto("/zh");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  test("unknown paths render the localized 404 with site chrome", async ({ page }) => {
    const response = await page.goto("/de/gibt-es-nicht");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seite nicht gefunden");
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("homepage declares hreflang alternates for all locales", async ({ page }) => {
    await page.goto("/en");
    const hreflangs = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("hreflang")));
    expect(hreflangs.sort()).toEqual(
      ["ar", "de", "en", "es", "fr", "it", "pt", "ru", "tr", "x-default", "zh-Hans"].sort(),
    );
  });
});

test.describe("header", () => {
  test("language switcher changes locale, keeps the path and remembers the choice", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop control; mobile uses the drawer");
    await page.goto("/en/missing-page");
    await page
      .getByRole("banner")
      .getByRole("button", { name: /^Language:/ })
      .click();
    await page.getByRole("menuitemradio", { name: "Deutsch" }).click();
    await expect(page).toHaveURL(/\/de\/missing-page$/);
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === "NEXT_LOCALE")?.value).toBe("de");
  });

  test("header offers no currency switcher (all prices are in US dollars)", async ({ page }) => {
    await page.goto("/en");
    await expect(page.getByRole("button", { name: /^Currency:/ })).toHaveCount(0);
  });

  test("mobile menu opens as a dialog, traps focus and closes with Escape", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/en");
    const dialog = page.getByRole("dialog");
    // The menu button is server-rendered; a tap before the page has hydrated does nothing, so try again.
    await expect(async () => {
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();
    // Tours, excursions and the other trip links sit in the drawer's Tours accordion.
    await dialog.getByText("Tours", { exact: true }).click();
    await expect(dialog.getByRole("link", { name: "All Excursions" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("skip link moves focus to main content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard test");
    await page.goto("/en");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("main navigation links point at localized routes", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop nav");
    await page.goto("/it");
    const nav = page.getByRole("navigation", { name: "Navigazione principale" }).first();
    await expect(nav.getByRole("link", { name: "Destinazioni" })).toHaveAttribute("href", "/it/destinations");
    // Tours and excursions sit in the Tours mega menu.
    await nav.getByRole("button", { name: "Tour", exact: true }).click();
    await expect(page.getByRole("link", { name: "Tutte le escursioni" }).first()).toHaveAttribute(
      "href",
      "/it/excursions",
    );
  });
});

test("design system preview is not indexable", async ({ page }) => {
  await page.goto("/en/design-system");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

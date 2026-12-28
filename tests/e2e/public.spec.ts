import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { animationsSettled } from "../support/settled";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const pages = [
  "/en/destinations",
  "/en/destinations/cairo",
  "/ar/destinations/cairo",
  "/en/tours",
  "/de/excursions",
  "/en/contact",
  "/en/tailor-made-tours",
  "/ar/tailor-made-tours",
  "/en/travel-guide",
  "/en/heritage",
  "/zh/red-sea",
  "/en/about",
  "/en/facts",
  "/en/legal/cookie-preferences",
  "/en/how-to-pay",
  "/en/faq",
  "/en/legal/privacy-policy",
  "/en/search?q=nile",
  "/ru/search?q=nothing-matches-this",
  "/en/saved",
  "/en/track-booking",
  "/en/leave-a-review",
  "/en/newsletter/confirm?token=invalid",
];

test.describe("public pages: accessibility (WCAG 2.2 AA rules)", () => {
  for (const path of pages) {
    test(`no axe violations on ${path}`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await animationsSettled(page);
      const results = await new AxeBuilder({ page })
        .withTags(tags)
        .exclude("[data-live-announcer]")
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
    });
  }
});

test.describe("public pages: behaviour", () => {
  test("unknown records answer with a real 404 status", async ({ page }) => {
    for (const path of [
      "/en/destinations/atlantis",
      "/en/tours/nope",
      "/en/excursions/nope",
      "/en/travel-guide/nope",
      "/en/legal/nope",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
    }
  });

  test("destination pages link to their translations", async ({ page }) => {
    await page.goto("/en/destinations/cairo");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Cairo/);
    const it = await page.locator('link[rel="alternate"][hreflang="it"]').getAttribute("href");
    expect(it).toContain("/it/destinations/il-cairo");
  });

  test("the catalogue explains when no experience matches the filters", async ({ page }) => {
    // El Gouna has excursions only, in the starter catalogue (D-058) and in the booking fixtures.
    await page.goto("/en/tours?destination=el-gouna&sort=price-asc");
    await expect(page.getByRole("heading", { name: "No experiences match these filters" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Plan it with us" })).toBeVisible();
  });

  test("search finds destinations in the visitor's language", async ({ page }) => {
    await page.goto("/de/search");
    await page.getByRole("searchbox").first().fill("Assuan");
    await page.getByRole("searchbox").first().press("Enter");
    await expect(page).toHaveURL(/\/de\/search\?q=Assuan/);
    await expect(page.getByRole("main").getByRole("heading", { name: "Reiseziele" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Assuan", exact: true })).toBeVisible();
  });

  test("anyone can send a review from the open form", async ({ page }) => {
    await page.goto("/en/leave-a-review");
    const send = page.getByRole("button", { name: "Send review" });
    await page.getByLabel("Tour, excursion or cruise").selectOption({ index: 1 });
    await page.getByRole("radio", { name: "4 of 5" }).check({ force: true });
    await send.click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    // What was already chosen stays after an error.
    await expect(page.getByRole("radio", { name: "4 of 5" })).toBeChecked();
    await expect(page.getByLabel("Tour, excursion or cruise")).not.toHaveValue("");
    await page.locator("#r-name").fill("Maria Rossi");
    await page.locator("#r-email").fill(`review-${Date.now()}@example.test`);
    await page.locator("#r-message").fill("Friendly guide, clean boat and plenty of time in the water.");
    await page.locator("#r-consent").check();
    await send.click();
    await expect(page.getByText("Thank you. Your review was sent")).toBeVisible();
  });

  test("the contact form validates and then sends", async ({ page }) => {
    await page.goto("/en/contact");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    await page.getByLabel("Full name").fill("E2E Visitor");
    await page.getByLabel("Email address").fill(`e2e.${Date.now()}@example.test`);
    await page.getByLabel("Your message").fill("We are planning a week in Egypt next spring.");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Thank you, your message has been sent")).toBeVisible();
  });

  test("the tailor-made form moves step by step and checks required fields", async ({ page }) => {
    await page.goto("/en/tailor-made-tours");
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 1 of 5")).toBeVisible(); // required fields block the step
    await page.getByLabel("Full name").fill("E2E Traveller");
    await page.getByLabel("Email address").fill(`tm.${Date.now()}@example.test`);
    await page.getByLabel("Country of residence").selectOption("DE");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 2 of 5")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("E2E Traveller");
  });

  test("a newsletter link is only used on a button press", async ({ page }) => {
    await page.goto("/en/newsletter/confirm?token=not-a-real-token-but-long-enough");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confirm your subscription");
    await page.getByRole("button", { name: "Confirm subscription" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link is not valid");
  });

  test("saved experiences ask visitors to sign in", async ({ page }) => {
    await page.goto("/en/saved");
    await expect(page.getByRole("heading", { name: "Sign in to see your saved experiences" })).toBeVisible();
  });

  test("track booking answers without revealing whether a reference exists", async ({ page }) => {
    await page.goto("/en/track-booking");
    await page.getByLabel("Booking reference").fill("NLV-NONE-0000");
    await page.getByLabel("Email address").fill("nobody@example.test");
    await page.getByRole("button", { name: "Find booking" }).click();
    await expect(page.getByText(/We could not find a booking/)).toBeVisible();
  });

  test("sitemap and robots are served", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain("/en/destinations/cairo");
    expect(xml).toContain('hreflang="it"');
    expect(xml).not.toContain("/legal/");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /dashboard");
    expect(robots).toContain("Sitemap:");
  });
});

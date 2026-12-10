import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Booking from the website (Phase 4). Uses the test products from `tests/support/e2e-booking-fixtures.ts`.
 * Prices: adult $45, child $22.50, required park fee $5 per paying traveller, lunch $12 per person.
 */
async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .exclude("[data-live-announcer]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

const summary = (page: Page) => page.getByRole("complementary", { name: /Your booking/ });

test("a guest books an instantly confirmed excursion and finds it with Track Booking", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `guest-${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;

  await page.goto("/en/excursions/e2e-instant-boat-trip-en");
  await expect(page.getByText("Your booking is confirmed straight away.")).toBeVisible();
  await page.locator("a[href*='/book/']").filter({ hasText: "Book now" }).click();
  await expect(page).toHaveURL(/\/en\/book\/e2e-instant-boat-trip-en$/);
  await expect(page.getByRole("heading", { level: 1, name: /Book: E2E boat trip/ })).toBeVisible();

  // Date and start time.
  const day = page
    .getByRole("list", { name: "Choose a date" })
    .getByRole("button", { disabled: false })
    .first();
  await day.click();
  // The first open day may offer only the later start (the 24-hour cut-off), so take the first time shown.
  await page.getByRole("radio").first().check();
  await expect(summary(page).getByText("$50.00")).toBeVisible(); // 1 adult + park fee
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();

  // Travellers: 2 adults, 1 child.
  await expect(page.getByRole("heading", { level: 2, name: "Travellers" })).toBeFocused();
  await page.getByRole("button", { name: "Add one: Adults" }).click();
  await page.getByRole("button", { name: "Add one: Children" }).click();
  await expect(summary(page).getByText("$127.50")).toBeVisible(); // 90 + 22.50 + 15
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();

  // Extras: lunch for two.
  await page.getByRole("button", { name: "Add one: Lunch on board" }).click();
  await page.getByRole("button", { name: "Add one: Lunch on board" }).click();
  await expect(summary(page).getByText("$151.50")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // Details are required before going on.
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Your details" })).toBeVisible();
  await page.getByLabel("Full name").fill("Lena Fischer");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Phone number with country code").fill("+49 30 1234567");
  await page.getByLabel("Adult 1").fill("Lena Fischer");
  await page.getByLabel("Adult 2").fill("Jonas Fischer");
  await page.getByLabel("Child 1").fill("Mia Fischer");
  await page.getByLabel("Pickup point").selectOption({ label: "E2E Marina" });
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();

  // Review: an unknown promotion code is explained and not applied.
  await page.getByLabel(/Promotion code/).fill("NOT-A-CODE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("We do not recognise this code.")).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(summary(page).getByText("$151.50")).toBeVisible();
  await expect(page.getByText("Nothing is charged now.")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByLabel(/I accept the booking terms/).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();

  await expect(page.getByRole("heading", { name: "Your booking is confirmed" })).toBeVisible({
    timeout: 15_000,
  });
  const reference = (await page.getByText(/^NLV-[0-9A-Z]{4}-[0-9A-Z]{4}$/).textContent())!.trim();
  await expect(page.getByText(email)).toBeVisible();
  await expectNoAxeViolations(page);

  // Pay page (Phase 9): reached from the confirmation; no method is switched on in the test data.
  const payHref = (await page.getByRole("link", { name: "Pay now" }).getAttribute("href"))!;
  await page.goto(payHref);
  await expect(page.getByRole("heading", { level: 1, name: "Pay for your booking" })).toBeVisible();
  await expect(page.getByText("$151.50").first()).toBeVisible();
  await expect(page.getByText(/Online payment is not available yet/)).toBeVisible();
  await expectNoAxeViolations(page);
  await page.goto(payHref.replace("/en/", "/ar/"));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "ادفع ثمن حجزك" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.goto(payHref.replace(/k=[^&]+/, "k=not-the-right-key-00000"));
  await expect(page.getByText(/This payment link is not valid/)).toBeVisible();

  await page.goto("/en/track-booking");
  await page.getByLabel("Booking reference").fill(reference);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Find booking" }).click();
  await expect(page.getByText(`Booking ${reference}`)).toBeVisible();
  const result = page.getByRole("status");
  await expect(result.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(result.getByText("$151.50")).toBeVisible();
  await expect(result.getByRole("link", { name: "Pay now" })).toHaveAttribute("href", payHref);
});

test("a booking request asks for a preferred date and says it will be confirmed by email", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/en/excursions/e2e-request-desert-trip-en");
  await page.getByRole("link", { name: "Request to book" }).click();
  const date = new Date(Date.now() + 25 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Preferred date").fill(date);
  await expect(summary(page).getByText("$50.00")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click(); // travellers
  await page.getByRole("button", { name: "Continue" }).click(); // extras
  await page.getByLabel("Full name").fill("Omar Haddad");
  await page.getByLabel("Email address").fill(`request-${Date.now()}@example.com`);
  await page.getByLabel("Phone number with country code").fill("+20 100 123 4567");
  await page.getByLabel("Adult 1").fill("Omar Haddad");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/I accept the booking terms/).check();
  await page.getByRole("button", { name: "Send booking request" }).click();
  await expect(page.getByRole("heading", { name: "Your booking request has been sent" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page
      .getByRole("region", { name: "Your booking request has been sent" })
      .getByText(/usually within one working day/),
  ).toBeVisible();
});

test("the booking page works in Arabic, right to left", async ({ page }) => {
  await page.goto("/ar/book/e2e-instant-boat-trip-ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: /احجز/ })).toBeVisible();
  await page
    .getByRole("list", { name: "اختر تاريخًا" })
    .getByRole("button", { disabled: false })
    .first()
    .click();
  await page.getByRole("radio").first().check();
  await expect(page.getByRole("complementary", { name: "حجزك" }).getByText("الإجمالي")).toBeVisible();
  await expectNoAxeViolations(page);
});

test("unknown booking pages answer 404", async ({ request }) => {
  expect((await request.get("/en/book/no-such-experience")).status()).toBe(404);
  expect(
    (await request.get("/api/availability?locale=en&product=nope&from=2027-01-01&to=2027-01-31")).status(),
  ).toBe(400);
});

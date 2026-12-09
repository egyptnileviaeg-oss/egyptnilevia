import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Account pages against the real stack: database, Better Auth and SMTP (Mailpit).
 * Needs `docker compose up -d` locally; CI starts the same services.
 */
const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

const accountPages = [
  "/en/login",
  "/en/register",
  "/en/forgot-password",
  "/en/reset-password",
  "/en/login/verify",
  "/ar/login",
  "/ar/register",
  "/dashboard/sign-in",
  "/dashboard/forgot-password",
];

test.describe("accessibility of account pages (WCAG 2.2 AA rules)", () => {
  for (const path of accountPages) {
    test(`no axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
    });
  }
});

test.describe("protected areas", () => {
  test("customer pages send visitors to sign-in and keep the return path", async ({ page }) => {
    await page.goto("/en/customer/bookings");
    await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Fcustomer%2Fbookings$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  });

  test("the dashboard sends visitors to staff sign-in", async ({ page }) => {
    await page.goto("/dashboard/staff");
    await expect(page).toHaveURL(/\/dashboard\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  });

  test("the cron endpoint rejects calls without the secret", async ({ request }) => {
    const response = await request.post("/api/cron/email");
    expect(response.status()).toBe(401);
  });
});

async function verificationLink(request: APIRequestContext, email: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${email}"` } });
        const { messages } = (await search.json()) as { messages: { ID: string }[] };
        if (!messages?.length) return false;
        const message = await (await request.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json();
        link = String(message.Text).match(/https?:\/\/\S+\/api\/auth\/verify-email\S+/)?.[0];
        return !!link;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return link!;
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .exclude("[data-live-announcer]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

/** Books the E2E boat trip for one adult and returns the booking reference (contact details are prefilled when signed in). */
async function bookBoatTrip(page: Page, contact?: { name: string; email: string }) {
  await page.goto("/en/book/e2e-instant-boat-trip-en");
  await page
    .getByRole("list", { name: "Choose a date" })
    .getByRole("button", { disabled: false })
    .first()
    .click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click(); // travellers
  await page.getByRole("button", { name: "Continue" }).click(); // extras
  if (contact) {
    await page.getByLabel("Full name").fill(contact.name);
    await page.getByLabel("Email address").fill(contact.email);
  }
  await page.getByLabel("Phone number with country code").fill("+20 100 123 4567");
  await page.getByLabel("Adult 1").fill(contact?.name ?? "Laila Hassan");
  await page.getByLabel("Pickup point").selectOption({ label: "E2E Marina" });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/I accept the booking terms/).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("heading", { name: "Your booking is confirmed" })).toBeVisible({
    timeout: 15_000,
  });
  return (await page.getByText(/^NLV-[0-9A-Z]{4}-[0-9A-Z]{4}$/).textContent())!.trim();
}

test.describe("customer account", () => {
  test("sign up, confirm the email and use the account: bookings, support, profile and security", async ({
    page,
    request,
    isMobile,
  }) => {
    test.skip(isMobile, "one sign-up per run keeps within the sign-up rate limit");
    test.setTimeout(180_000);
    const email = `e2e-${Date.now()}@example.com`;

    // Someone else's booking, made as a guest: the account must never show it.
    const otherReference = await bookBoatTrip(page, {
      name: "Omar Haddad",
      email: `other-${Date.now()}@example.com`,
    });

    await page.goto("/en/register");
    await page.getByLabel("Full name").fill("Laila Hassan");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("Nile-river-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("status")).toContainText("Check your inbox");

    // Not verified yet: sign-in is refused and a fresh link is sent.
    await page.goto("/en/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("Nile-river-2026!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toContainText(
      "Please confirm your email address first",
    );

    await page.goto(await verificationLink(request, email));
    await expect(page).toHaveURL(/\/en\/customer\?verified=1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Welcome, Laila Hassan" })).toBeVisible();
    await expect(page.getByText("You have no upcoming trips.")).toBeVisible();
    await expectNoAxeViolations(page);

    // A signed-in customer who opens the sign-in page goes straight to the account.
    await page.goto("/en/login");
    await expect(page).toHaveURL(/\/en\/customer$/);

    // A booking made while signed in belongs to the account.
    const reference = await bookBoatTrip(page);
    await page.goto("/en/customer/bookings");
    await expect(page.getByRole("heading", { level: 1, name: "My bookings" })).toBeVisible();
    await page.locator(`a[href$="/customer/bookings/${reference}"]`).click();
    await expect(page.getByRole("heading", { level: 1, name: `Booking ${reference}` })).toBeVisible();
    await expect(page.getByText("Booking received")).toBeVisible();
    await expect(page.getByRole("article").getByText("Confirmed", { exact: true })).toBeVisible();
    await expectNoAxeViolations(page);

    // Another customer's booking answers with a real 404.
    const notMine = await page.goto(`/en/customer/bookings/${otherReference}`);
    expect(notMine?.status()).toBe(404);

    // Ask about the booking from its page.
    await page.goto(`/en/customer/bookings/${reference}`);
    await page.getByRole("link", { name: "Ask about this booking" }).click();
    await expect(page.getByLabel("Topic")).toHaveValue("BOOKING");
    await expect(page.getByLabel("Booking", { exact: true })).toHaveValue(reference);
    await page.getByLabel("Message").fill("Can you pick us up from the marina gate?");
    await expectNoAxeViolations(page);
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page).toHaveURL(/\/en\/customer\/support\/SUP-[0-9A-Z]{4}-[0-9A-Z]{4}\?sent=1$/);
    await expect(page.getByText("Can you pick us up from the marina gate?")).toBeVisible();
    await page.getByRole("textbox", { name: "Your reply" }).fill("We are two adults, one large bag.");
    await page.getByRole("button", { name: "Send reply" }).click();
    await expect(page.getByText("We are two adults, one large bag.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your reply" })).toHaveValue("");
    await expectNoAxeViolations(page);

    // Notifications: the booking confirmation is listed.
    await page.goto("/en/customer/notifications");
    await expect(page.getByText(`Booking ${reference} is confirmed`)).toBeVisible();

    // Profile: save a phone number and country.
    await page.goto("/en/customer/profile");
    await page.getByLabel("Phone number with country code").fill("+20 100 765 4321");
    await page.getByRole("combobox", { name: "Country", exact: true }).selectOption("EG");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Your details were saved.")).toBeVisible();
    await expectNoAxeViolations(page);
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download my data" }).click();
    expect((await download).suggestedFilename()).toMatch(/^egypt-nilevia-data-\d{4}-\d{2}-\d{2}\.json$/);

    // Security: sessions are listed with this device.
    await page.goto("/en/customer/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Security" })).toBeVisible();
    await expect(page.getByText("This device")).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("a wrong password shows a clear error without revealing whether the account exists", async ({
    page,
  }) => {
    await page.goto("/en/login");
    await page.getByLabel("Email address").fill(`nobody-${Date.now()}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toHaveText(
      "The email address or password is not correct.",
    );
    await expect(page.getByLabel("Email address")).not.toHaveValue("");
  });
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext } from "@playwright/test";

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
  test("customer settings send visitors to sign-in and keep the return path", async ({ page }) => {
    await page.goto("/en/customer/settings");
    await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Fcustomer%2Fsettings$/);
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

test.describe("customer account", () => {
  test("sign up, confirm the email and reach account settings", async ({ page, request, isMobile }) => {
    test.skip(isMobile, "one sign-up per run keeps within the sign-up rate limit");
    const email = `e2e-${Date.now()}@example.com`;

    await page.goto("/en/register");
    await page.getByLabel("Full name").fill("Laila Hassan");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill("Nile-river-2026!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("status")).toContainText("Check your inbox");

    // Not verified yet: sign-in is refused and a fresh link is sent.
    await page.goto("/en/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill("Nile-river-2026!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toContainText(
      "Please confirm your email address first",
    );

    await page.goto(await verificationLink(request, email));
    await expect(page).toHaveURL(/\/en\/customer\/settings\?verified=1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Account settings" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText("This device")).toBeVisible();

    // A signed-in customer who opens the sign-in page goes straight to the account.
    await page.goto("/en/login");
    await expect(page).toHaveURL(/\/en\/customer\/settings$/);
  });

  test("a wrong password shows a clear error without revealing whether the account exists", async ({
    page,
  }) => {
    await page.goto("/en/login");
    await page.getByLabel("Email address").fill(`nobody-${Date.now()}@example.com`);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toHaveText(
      "The email address or password is not correct.",
    );
    await expect(page.getByLabel("Email address")).not.toHaveValue("");
  });
});

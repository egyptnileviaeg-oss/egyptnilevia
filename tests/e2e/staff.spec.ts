import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { expect, test, type Page } from "@playwright/test";

/**
 * Staff onboarding end to end: the owner's invitation script, accepting the invitation,
 * mandatory two-factor setup, then the dashboard. Needs the database (docker compose).
 */
const PASSWORD = "Pyramid-sunrise-2026!";

function inviteSuperAdmin(email: string, baseURL: string): string {
  const out = execFileSync(
    "npx",
    ["tsx", "--conditions=react-server", "scripts/create-super-admin.ts", "--email", email],
    {
      encoding: "utf8",
      env: { ...process.env, APP_URL: baseURL },
    },
  );
  const url = out.match(/https?:\/\/\S+\/dashboard\/invite\/\S+/)?.[0];
  if (!url) throw new Error(`No invitation link in script output:\n${out}`);
  return url;
}

async function totp(secret: string) {
  const raw = new TextDecoder().decode(base32.decode(secret));
  return createOTP(raw, { digits: 6, period: 30 }).totp();
}

async function expectNoAxeViolations(page: Page) {
  // React Aria's off-screen live announcer briefly references the pending button after it unmounts
  // (a transient "Loading" announcement), which axe reports as an unlabelled image. Page content is checked.
  const results = await new AxeBuilder({ page })
    .exclude("[data-live-announcer]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")} × ${v.help}`,
    ),
  ).toEqual([]);
}

test("a new super admin accepts the invitation, sets up 2FA and reaches the dashboard", async ({
  page,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "one onboarding per run; the dashboard layout is covered on desktop");
  test.setTimeout(60_000);
  const email = `owner-${Date.now()}@example.com`;
  const link = inviteSuperAdmin(email, baseURL!);

  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: "Join the Egypt Nilevia team" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByLabel("Full name").fill("Nour Adel");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/sign-in\?welcome=1$/);

  // The link is single use.
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: "Invitation not valid" })).toBeVisible();

  await page.goto("/dashboard/sign-in");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Continue" }).click();

  // Without 2FA every dashboard page leads to the setup page.
  await expect(page).toHaveURL(/\/dashboard\/setup-2fa$/);
  await page.goto("/dashboard/staff");
  await expect(page).toHaveURL(/\/dashboard\/setup-2fa$/);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Scan the code" })).toBeVisible();
  await expectNoAxeViolations(page);
  const secret = (await page.locator("code").first().textContent())!.trim();
  await page.getByLabel("Authentication code").fill(await totp(secret));
  await page.getByRole("button", { name: "Turn on two-factor authentication" }).click();

  await expect(page).toHaveURL(/\/dashboard\?twoFactor=enabled$/);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Nour Adel" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.goto("/dashboard/staff");
  await expect(page.getByRole("heading", { level: 1, name: "Staff members" })).toBeVisible();
  await expect(page.getByRole("cell", { name: email })).toBeVisible();
  await expectNoAxeViolations(page);

  for (const path of [
    "/dashboard/staff/invitations",
    "/dashboard/staff/logins",
    "/dashboard/staff/activity",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoAxeViolations(page);
  }

  // Bookings: the waiting request from the E2E fixtures is confirmed by staff.
  await page.goto("/dashboard/bookings?status=PENDING");
  await expect(page.getByRole("heading", { level: 1, name: "Bookings" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("link", { name: /^NLV-/ }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/bookings\/[a-z0-9]+$/);
  await expect(page.locator("dd", { hasText: "Request (awaiting confirmation)" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByLabel("Add an internal note").fill("Checked with the desert camp: two places free.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Note added.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm request" }).click();
  // The page refreshes with the new status; the actions panel no longer offers confirmation.
  await expect(page.locator("dd", { hasText: /^Confirmed$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm request" })).toHaveCount(0);
  await expect(page.getByText(/Confirmed · Nour Adel/)).toBeVisible();
});

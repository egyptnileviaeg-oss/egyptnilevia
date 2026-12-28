import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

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
      (v) =>
        `${page.url()} ${v.id}: ${v.nodes
          .map((n) => {
            const related = [...n.any, ...n.all, ...n.none]
              .flatMap((c) => c.relatedNodes ?? [])
              .map((r) => r.target.join(" "));
            return related.length ? `${n.target.join(" ")} (near ${related.join(", ")})` : n.target.join(" ");
          })
          .join(", ")} × ${v.help}`,
    ),
  ).toEqual([]);
}

test("a new super admin accepts the invitation, sets up 2FA and reaches the dashboard", async ({
  page,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "one onboarding per run; the dashboard layout is covered on desktop");
  test.setTimeout(300_000);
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

  await page.goto("/dashboard/analytics");
  await expect(page.getByRole("heading", { level: 1, name: "Analytics" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.goto("/dashboard/products");
  await page
    .getByRole("button", { name: /^Actions for / })
    .first()
    .click();
  await expect(page.getByRole("menuitem", { name: "Duplicate as draft" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expectNoAxeViolations(page);

  for (const [path, heading] of [
    ["/dashboard/website-analytics", "Website Analytics & Content Views"],
    ["/dashboard/website-analytics/content?range=90d&sort=least", "Content report"],
    ["/dashboard/marketing/coupons?new=1", "Coupons"],
    ["/dashboard/marketing/newsletter", "Newsletter"],
    ["/dashboard/settings/health", "System health"],
    ["/dashboard/enquiries", "Customer enquiries"],
    ["/dashboard/support", "Customer support"],
    ["/dashboard/bookings", "Bookings"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expectNoAxeViolations(page);
  }
  // Phase 10 (D-066): the profile menu holds My account, View website and Sign out; the dashboard is an installable app.
  await page.goto("/dashboard");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/dashboard.webmanifest");
  await page.locator("header details[data-menu] > summary").last().click();
  await expect(page.getByRole("link", { name: "My account" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View website" })).toHaveAttribute("href", "/en");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("link", { name: "My account" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My account" })).toBeVisible();
  await expectNoAxeViolations(page);
  const manifest = await (await page.request.get("/dashboard.webmanifest")).json();
  expect(manifest.scope).toBe("/dashboard");

  await page.goto("/dashboard/marketing/coupons?new=1");
  const coupon = `E2E${Date.now().toString(36).toUpperCase()}`;
  await page.getByLabel("Code").fill(coupon);
  await page.getByLabel("Value (percent or US$)").fill("10");
  await page.getByRole("button", { name: "Create coupon" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Coupon saved." })).toBeVisible();
  await expect(page.getByRole("cell", { name: coupon, exact: true })).toBeVisible();

  // Full dashboard audit: every page in the sidebar opens, has one heading, passes axe on desktop,
  // and has no sideways page scroll on a phone (wide tables scroll inside their own box).
  const hrefs = await page
    .locator('nav[aria-label="Dashboard"] a')
    .evaluateAll((links) => [...new Set(links.map((l) => l.getAttribute("href")!))]);
  expect(hrefs.length).toBeGreaterThan(30);
  const problems: string[] = [];
  const details = new Set<string>();
  const DETAIL =
    /^\/dashboard\/(bookings|products|destinations|customers|enquiries|support|content\/(articles|pages))\/[a-z0-9]{10,}$/;
  const audit = async (href: string, collect: boolean) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const res = await page.goto(href);
    if (!res || res.status() >= 400) problems.push(`${href}: HTTP ${res?.status()}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    if ((await page.getByRole("heading", { level: 1 }).count()) !== 1) problems.push(`${href}: not one h1`);
    await expectNoAxeViolations(page);
    if (collect) {
      const first = await page
        .locator("main a[href^='/dashboard/']")
        .evaluateAll(
          (links, re) => links.map((l) => l.getAttribute("href")!).find((h) => new RegExp(re).test(h)),
          DETAIL.source,
        );
      if (first) details.add(first);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) problems.push(`${href}: ${overflow}px sideways scroll on a phone`);
  };
  for (const href of hrefs) await audit(href, true);
  expect(details.size).toBeGreaterThan(3);
  for (const href of details) await audit(href, false);
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(problems).toEqual([]);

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

  // ───── Phase 6: a new excursion from draft to the website ─────
  const stamp = Date.now().toString(36);
  const title = `Dolphin House snorkelling ${stamp}`;
  await page.goto("/dashboard/products/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add a tour or excursion" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByLabel("Main destination").selectOption({ label: "Hurghada" });
  await page.getByLabel("Title in English").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/products\/(?!new$)[a-z0-9]+$/);
  const productUrl = page.url();
  await expect(page.getByText("Choose a cover photo.")).toBeVisible();
  await expectNoAxeViolations(page);

  await page
    .getByLabel("Short summary (cards and search results)")
    .fill("A boat day to the reef where dolphins often swim, with two snorkel stops.");
  await page
    .getByRole("textbox", { name: /^Description/ })
    .fill("## The day\nWe leave the marina at eight.\n\n- Two reefs\n- Lunch on board");
  await page.getByRole("button", { name: "Save and publish English" }).click();
  await expect(page.getByText("Texts saved.")).toBeVisible();

  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Duration in minutes (excursions)").fill("420");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("link", { name: "Photos", exact: true }).click();
  const photo = await sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: Date.now() % 256, g: 110, b: Math.floor(Math.random() * 256) },
    },
  })
    .jpeg()
    .toBuffer();
  await page
    .getByLabel("Choose a cover photo")
    .setInputFiles({ name: `reef-${stamp}.jpg`, mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByText("Photos saved.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Replace cover" })).toBeVisible();
  const shade = (g: number) =>
    sharp({ create: { width: 900, height: 600, channels: 3, background: { r: Date.now() % 256, g, b: 40 } } })
      .jpeg()
      .toBuffer();
  await page.getByLabel("Choose gallery photos").setInputFiles([
    { name: `g1-${stamp}.jpg`, mimeType: "image/jpeg", buffer: await shade(10) },
    { name: `g2-${stamp}.jpg`, mimeType: "image/jpeg", buffer: await shade(200) },
  ]);
  await expect(page.getByRole("heading", { name: "Gallery (2)" })).toBeVisible();
  await expect(page.getByText("Photos saved.")).toBeVisible();
  await page.getByRole("button", { name: "Move photo 1 later" }).click();
  await expect(page.getByRole("img", { name: `g1-${stamp}.jpg` })).toBeVisible();
  await page.getByRole("button", { name: "Delete photo 2 from the gallery" }).click();
  await expect(page.getByRole("heading", { name: "Gallery (1)" })).toBeVisible();
  await expect(page.getByText("Photos saved.")).toBeVisible();
  // The saved-notices float over the page corner (and the buttons under it) until they are dismissed.
  const dismiss = page.getByRole("button", { name: "Dismiss" });
  while ((await dismiss.count()) > 0)
    await dismiss
      .first()
      .click({ timeout: 2000 })
      .catch(() => {});
  await expect(page.getByRole("button", { name: "Dismiss" })).toHaveCount(0);
  // Back to the top, so the sticky dashboard header does not sit over the cover photo buttons.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoAxeViolations(page);

  await page.getByRole("link", { name: "Prices", exact: true }).click();
  await page.getByRole("button", { name: "Add a price" }).click();
  await page.getByLabel("Price per person in US$, row 1").fill("55");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Prices saved.")).toBeVisible();
  // The saved-notice floats over the group band buttons below the prices until it is dismissed.
  while ((await dismiss.count()) > 0)
    await dismiss
      .first()
      .click({ timeout: 2000 })
      .catch(() => {});
  await expect(page.getByRole("button", { name: "Dismiss" })).toHaveCount(0);
  await expectNoAxeViolations(page);

  await page.getByRole("link", { name: "Availability", exact: true }).click();
  await page.getByRole("button", { name: "Add a schedule" }).click();
  for (const day of ["Monday", "Wednesday", "Saturday"]) await page.getByLabel(day).check();
  await page.getByLabel("Start times (24-hour, comma separated)").fill("08:00");
  await page.getByRole("button", { name: "Add schedule" }).click();
  await expect(page.getByText(/Schedule saved\. \d+ departure\(s\) added/)).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText("Published. It is now on the website in its published languages."),
  ).toBeVisible();
  const slug = title.toLowerCase().replace(/ /g, "-");
  const editor = page.url();
  await page.goto("/dashboard/products?type=excursion");
  await page.locator("summary", { hasText: "City:" }).click();
  await page
    .getByRole("navigation", { name: "Filter by city" })
    .getByRole("link", { name: "Hurghada" })
    .click();
  await expect(page).toHaveURL(/city=/);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.goto(editor);
  await page.goto(`/en/excursions/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("complementary").getByText("$55.00")).toBeVisible();

  // Every Phase 6 page opens for a Super Administrator and passes the accessibility check.
  await page.goto(productUrl.replace(/$/, "?tab=itinerary"));
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expectNoAxeViolations(page);
  for (const [path, heading] of [
    ["/dashboard", `Welcome, Nour Adel`],
    ["/dashboard/products?type=excursion", "Excursions"],
    ["/dashboard/media", "Media library"],
    ["/dashboard/destinations", "Destinations"],
    ["/dashboard/categories", "Categories"],
    ["/dashboard/availability", "Availability"],
    ["/dashboard/bookings/departures", "Upcoming departures"],
    ["/dashboard/bookings/new", "New booking"],
    ["/dashboard/customers", "Customers"],
    ["/dashboard/reviews", "Reviews"],
    ["/dashboard/reports", "Booking reports"],
    ["/dashboard/staff/roles", "Roles and permissions"],
    ["/dashboard/settings", "General settings"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expectNoAxeViolations(page);
  }
  await page.goto("/dashboard/destinations");
  await page.getByRole("link", { name: "Hurghada" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hurghada" })).toBeVisible();
  await expectNoAxeViolations(page);

  // An uploaded video gets a cover picture, taken from its first frame by this browser (D-082).
  await page.goto("/dashboard/media/videos");
  const uploaded = page.waitForResponse((r) => r.url().includes("/api/media/upload") && r.request().method() === "POST");
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/clip.mp4");
  const { url: clip } = (await (await uploaded).json()) as { url: string };
  await expect
    .poll(async () => (await page.request.get(clip.replace(".mp4", ".webp"))).headers()["content-type"], { timeout: 20_000 })
    .toBe("image/webp");

  // The confirmed booking from above: printable voucher and CSV export.
  await page.goto("/dashboard/bookings?status=CONFIRMED");
  await page.getByRole("link", { name: /^NLV-/ }).first().click();
  await page.getByRole("link", { name: "Printable voucher" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Booking voucher" })).toBeVisible();
  await expectNoAxeViolations(page);
  const csv = await page.request.get("/api/dashboard/bookings/export?status=CONFIRMED");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toMatch(/^\uFEFFReference,Status,Payment/);
});

import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import mariadb from "mariadb";

/** Website analytics in a real browser (D-073): consent first, then exactly one record per page shown. */
test.use({ storageState: { cookies: [], origins: [] } });

const isView = (r: { url(): string; method(): string }) => r.url().endsWith("/api/views") && r.method() === "POST";
function watch(page: Page) {
  const views: { id: string; path: string; referrer?: string }[] = [];
  page.on("request", (r) => {
    if (!isView(r)) return;
    const body = JSON.parse(r.postData() ?? "{}");
    if (body.view) views.push(body.view);
  });
  return views;
}
async function rows(ids: string[]) {
  const url = new URL(process.env.DATABASE_URL!);
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    allowPublicKeyRetrieval: true,
  });
  try {
    return (await conn.query(
      "SELECT viewKey, path, locale, visitorId, sessionId, isEntry, engagedSeconds FROM page_view WHERE viewKey IN (?) ORDER BY id",
      [ids],
    )) as Record<string, string | number>[];
  } finally {
    await conn.end();
  }
}

test("page views are recorded once each, only after consent", async ({ page, context }) => {
  const views = watch(page);
  await page.goto("/en/tours");
  const banner = page.getByRole("region", { name: "Your cookie choices" });
  await expect(banner).toBeVisible();
  await page.waitForTimeout(800);
  expect(views).toHaveLength(0);
  expect((await context.cookies()).map((c) => c.name)).not.toContain("nlv_stats");

  await banner.getByRole("button", { name: "Accept all" }).click();
  await expect.poll(() => views.length).toBe(1);

  // Navigation inside the app, a scroll and a resize (re-renders), then the browser's Back button.
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.querySelector('a[href="/en/contact"]') as HTMLAnchorElement).click());
  await expect(page).toHaveURL(/\/en\/contact$/);
  await expect.poll(() => views.length).toBe(2);
  await page.mouse.wheel(0, 600);
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(3700);
  expect(views).toHaveLength(2);
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/tours$/);
  await expect.poll(() => views.length).toBe(3);
  await page.goto("/ar/tours");
  await expect.poll(() => views.length).toBe(4);
  await page.waitForTimeout(800);
  expect(views.map((v) => v.path)).toEqual(["/en/tours", "/en/contact", "/en/tours", "/ar/tours"]);

  await expect.poll(async () => (await rows(views.map((v) => v.id))).length).toBe(4);
  const saved = await rows(views.map((v) => v.id));
  expect(saved.map((r) => r.path)).toEqual(["/en/tours", "/en/contact", "/en/tours", "/ar/tours"]);
  expect(new Set(saved.map((r) => r.visitorId)).size).toBe(1);
  expect(new Set(saved.map((r) => r.sessionId)).size).toBe(1);
  expect(saved.map((r) => Number(r.isEntry))).toEqual([1, 0, 0, 0]);
  expect(Number(saved[0]!.engagedSeconds)).toBeGreaterThanOrEqual(1);
  const cookie = (await context.cookies("http://localhost/api/views")).find((c) => c.name === "nlv_stats");
  expect(cookie?.httpOnly).toBe(true);

  // Changing one's mind removes the cookie and stops the counting.
  await page.evaluate(() => {
    localStorage.setItem("nilevia.consent.v2", '{"statistics":false,"marketing":false}');
    window.dispatchEvent(new Event("nilevia:consent"));
  });
  await expect
    .poll(async () => (await context.cookies("http://localhost/api/views")).some((c) => c.name === "nlv_stats"))
    .toBe(false);
  await page.goto("/en/faq");
  await page.waitForTimeout(800);
  expect(views).toHaveLength(4);
});

test("analytics figures are closed to the public", async ({ request }) => {
  expect((await request.get("/api/dashboard/website-analytics")).status()).toBe(401);
  expect((await request.get("/api/views")).status()).toBe(405);
  const page = await request.get("/dashboard/website-analytics", { maxRedirects: 0 });
  expect(await page.text()).not.toContain("Unique visitors");
});

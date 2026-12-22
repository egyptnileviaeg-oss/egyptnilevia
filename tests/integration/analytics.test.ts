import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/views/route";
import { POST as cron } from "@/app/api/cron/departures/route";
import { db } from "@/server/db";
import { recordView, viewPayload } from "@/server/modules/analytics/collect";
import { clearPageCache, resolvePage } from "@/server/modules/analytics/pages";
import {
  contentReport,
  contentReportCsv,
  previousPeriod,
  rangeDates,
  readFilters,
  websiteAnalytics,
} from "@/server/modules/analytics/reports";
import { purgeOldPageViews, retentionMonths, saveRetention } from "@/server/modules/analytics/retention";
import { classifySource, deviceOf, isBot, sealVisitor, openVisitor } from "@/server/modules/analytics/visitor";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { makeStaff } from "../support/auth-helpers";
import { makeProduct } from "../support/booking-fixtures";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ownHosts = new Set(["localhost:3000"]);

/** A browser: keeps its cookie between views. `at` is a UTC instant. */
function browser(ua = UA, ip = `198.51.100.${Math.floor(Math.random() * 250)}-${randomUUID()}`) {
  let cookie: string | undefined;
  return {
    get cookie() {
      return cookie;
    },
    async open(path: string, at: string, extra: Record<string, unknown> = {}) {
      const id = (extra.id as string) ?? randomUUID();
      const payload = viewPayload.parse({ view: { path, ...extra, id } });
      const r = await recordView(payload, { cookie, ua, ip, ownHosts, now: new Date(at) });
      cookie = r.cookie ?? cookie;
      return { ...r, id };
    },
    async engaged(id: string, seconds: number, at: string) {
      return recordView(viewPayload.parse({ engaged: { id, seconds } }), { cookie, ua, ip, ownHosts, now: new Date(at) });
    },
  };
}

beforeEach(async () => {
  await db.pageView.deleteMany();
  await db.rateLimitBucket.deleteMany();
  clearPageCache();
});

const custom = (from: string, to: string, more = {}) => readFilters({ range: "custom", from, to, ...more });

describe("collecting page views", () => {
  it("counts each view once and works out visitor, visit, page, language and device itself", async () => {
    const b = browser();
    const first = await b.open("/en/tours", "2026-05-04T10:00:00Z", { referrer: "https://www.google.com/" });
    expect(first.outcome).toBe("recorded");
    // The same request again (a replay or a retry) changes nothing.
    expect((await b.open("/en/tours", "2026-05-04T10:01:00Z", { id: first.id })).outcome).toBe("duplicate");
    // The same page again straight away is one view; later it is a new one.
    await b.open("/en/tours", "2026-05-04T10:02:00Z");
    expect((await b.open("/en/tours", "2026-05-04T10:02:03Z")).outcome).toBe("duplicate");
    // Another language is another view of the same page.
    expect((await b.open("/ar/tours", "2026-05-04T10:02:04Z")).outcome).toBe("recorded");
    const rows = await db.pageView.findMany({ orderBy: { id: "asc" } });
    expect(rows.map((r) => [r.pageKey, r.locale, r.isEntry, r.source])).toEqual([
      ["category:tours", "en", true, "search"],
      ["category:tours", "en", false, "search"],
      ["category:tours", "ar", false, "search"],
    ]);
    expect(new Set(rows.map((r) => r.visitorId)).size).toBe(1);
    expect(new Set(rows.map((r) => r.sessionId)).size).toBe(1);
    expect(rows[0]).toMatchObject({ device: "desktop", browser: "Chrome", referrerHost: "google.com", isNewVisitor: true });
  });

  it("starts a new visit after 30 quiet minutes and knows the visitor is returning", async () => {
    const b = browser(PHONE);
    await b.open("/en", "2026-05-04T10:00:00Z");
    await b.open("/en/contact", "2026-05-04T10:29:00Z");
    await b.open("/en/faq", "2026-05-04T11:00:00Z");
    const rows = await db.pageView.findMany({ orderBy: { id: "asc" } });
    expect(rows.map((r) => [r.isEntry, r.isNewVisitor, r.device])).toEqual([
      [true, true, "mobile"],
      [false, true, "mobile"],
      [true, false, "mobile"],
    ]);
    expect(new Set(rows.map((r) => r.visitorId)).size).toBe(1);
  });

  it("uses the Cairo calendar day", async () => {
    // 22:30 UTC on 4 May is already 5 May in Cairo (summer time).
    await browser().open("/en", "2026-05-04T22:30:00Z");
    expect((await db.pageView.findFirstOrThrow()).day.toISOString().slice(0, 10)).toBe("2026-05-05");
  });

  it("ignores unknown and private addresses, and bots", async () => {
    const b = browser();
    for (const path of [
      "/en/tours/no-such-tour",
      "/en/customer/bookings",
      "/en/pay/NLV-123",
      "/en/login",
      "/en/newsletter/confirm",
      "/dashboard",
      "/xx/tours",
      "/en/%E0%A4%A",
    ])
      expect([path, (await b.open(path, "2026-05-04T10:00:00Z")).outcome]).toEqual([path, "ignored"]);
    const bot = browser("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
    expect((await bot.open("/en", "2026-05-04T10:00:00Z")).outcome).toBe("ignored");
    expect(await db.pageView.count()).toBe(0);
  });

  it("limits repeats, new visitors per address and requests per minute", async () => {
    const b = browser();
    for (let i = 0; i < 25; i++) await b.open("/en", new Date(Date.UTC(2026, 4, 4, 8, i)).toISOString());
    expect(await db.pageView.count()).toBe(20);

    // One address dropping its cookie every time is stopped at 60 visitors an hour.
    const now = Date.now();
    const outcomes: string[] = [];
    for (let i = 0; i < 70; i++) {
      const r = await recordView(viewPayload.parse({ view: { id: randomUUID(), path: "/en/faq" } }), {
        ua: UA,
        ip: "203.0.113.77",
        ownHosts,
        now: new Date(now),
      });
      outcomes.push(r.outcome);
    }
    expect(outcomes.filter((o) => o === "recorded")).toHaveLength(60);
    expect(outcomes.slice(60).every((o) => o === "limited")).toBe(true);
  });

  it("does not accept a forged or changed cookie", async () => {
    const state = { v: "x", c: 1_000, s: "y", l: 1_000, n: false, src: "direct" as const, ref: null };
    const good = sealVisitor(state);
    expect(openVisitor(good, 2_000)).toEqual(state);
    const [, signature] = good.split(".");
    const changed = Buffer.from(JSON.stringify({ ...state, v: "z" })).toString("base64url");
    expect(openVisitor(`${changed}.${signature}`, 2_000)).toBeNull();
    expect(openVisitor(good, 2_000 + 400 * 86_400_000)).toBeNull();
  });

  it("keeps time on page within the time that passed, for the visitor's own view only", async () => {
    const b = browser();
    const { id } = await b.open("/en", "2026-05-04T10:00:00Z");
    await b.engaged(id, 5000, "2026-05-04T10:00:40Z");
    expect((await db.pageView.findFirstOrThrow()).engagedSeconds).toBe(41);
    const other = browser();
    await other.open("/en/faq", "2026-05-04T10:00:00Z");
    await other.engaged(id, 500, "2026-05-04T10:20:00Z");
    expect((await db.pageView.findFirstOrThrow({ where: { viewKey: id } })).engagedSeconds).toBe(41);
  });

  it("stores no personal data", async () => {
    const b = browser(UA, "203.0.113.200");
    await b.open("/en", "2026-05-04T10:00:00Z", { referrer: "https://example.org/private?email=a@b.c" });
    const row = await db.pageView.findFirstOrThrow();
    const text = JSON.stringify(row, (_, v) => (typeof v === "bigint" ? String(v) : v));
    expect(text).not.toContain("203.0.113.200");
    expect(text).not.toContain("a@b.c");
    expect(text).not.toContain("Mozilla");
    expect(row.referrerHost).toBe("example.org");
  });
});

describe("the public endpoint", () => {
  const send = (body: unknown, origin: string | null = "http://localhost:3000") =>
    POST(
      new NextRequest("http://localhost:3000/api/views", {
        method: "POST",
        body: typeof body === "string" ? body : JSON.stringify(body),
        headers: { "user-agent": UA, ...(origin ? { origin } : {}) },
      }),
    );
  it("accepts views from this website only, and never returns figures", async () => {
    const view = { view: { id: randomUUID(), path: "/en" } };
    expect((await send(view, "https://evil.example")).status).toBe(403);
    expect((await send(view, null)).status).toBe(403);
    expect((await send("not json")).status).toBe(400);
    expect((await send({ view: { id: "1", path: "/en" } })).status).toBe(400);
    expect((await send("x".repeat(5000))).status).toBe(413);
    expect(await db.pageView.count()).toBe(0);
    const ok = await send(view);
    expect(ok.status).toBe(204);
    expect(await ok.text()).toBe("");
    expect(ok.headers.get("set-cookie")).toMatch(/^nlv_stats=.+HttpOnly/i);
    expect(await db.pageView.count()).toBe(1);
  });
});

describe("pages", () => {
  it("tells tours, excursions and Nile cruises apart", async () => {
    const product = await makeProduct();
    const t = await db.productTranslation.findFirstOrThrow({ where: { productId: product.id, locale: "en" } });
    const type = product.type === "TOUR" ? "tour" : "excursion";
    const page = await resolvePage(`/en/${type}s/${t.slug}`);
    expect(page).toMatchObject({ pageType: type, contentId: product.id, title: t.title });
    expect(await resolvePage(`/en/${type === "tour" ? "excursions" : "tours"}/${t.slug}`)).toBeNull();
    const cruises = await db.category.upsert({
      where: { key: "nile-cruises" },
      create: { key: "nile-cruises", appliesTo: ["TOUR"] },
      update: {},
    });
    await db.productCategory.create({ data: { productId: product.id, categoryId: cruises.id } });
    expect(await resolvePage(`/en/${type}s/${t.slug}`)).toMatchObject({ pageType: "cruise", pageKey: page!.pageKey });
    expect(await resolvePage(`/en/book/${t.slug}`)).toMatchObject({ pageType: "booking" });
  });
});

describe("reports", () => {
  async function sample() {
    const a = browser();
    const b = browser(PHONE);
    // A: Monday search visit of three pages, then a direct visit on Wednesday.
    const v = await a.open("/en", "2026-05-04T09:00:00Z", { referrer: "https://www.bing.com/" });
    await a.engaged(v.id, 20, "2026-05-04T09:01:00Z");
    await a.open("/en/tours", "2026-05-04T09:02:00Z");
    await a.open("/en/contact", "2026-05-04T09:05:00Z");
    await a.open("/en/tours", "2026-05-06T09:00:00Z");
    // B: one page in Arabic from Instagram on Sunday 10 May.
    await b.open("/ar/tours", "2026-05-10T09:00:00Z", { referrer: "https://l.instagram.com/" });
  }

  it("adds up views, visitors, sessions, sources, landing and exit pages", async () => {
    await sample();
    const { actor } = await makeStaff(["marketing_manager"]);
    const r = await websiteAnalytics(actor, custom("2026-05-01", "2026-05-31"), "week");
    expect(r.now).toEqual({
      views: 5,
      visitors: 2,
      sessions: 3,
      newVisitors: 2,
      returningVisitors: 0,
      engagement: 20,
      engagementViews: 1,
    });
    expect(r.buckets.filter((b) => b.views)).toEqual([
      { key: "2026-05-04", views: 5, visitors: 2 },
    ]);
    expect(r.buckets.map((b) => b.key)).toEqual(["2026-04-27", "2026-05-04", "2026-05-11", "2026-05-18", "2026-05-25"]);
    expect(Object.fromEntries(r.sources.map((s) => [s.key, s.sessions]))).toEqual({ search: 1, direct: 1, social: 1 });
    expect(Object.fromEntries(r.devices.map((s) => [s.key, s.views]))).toEqual({ desktop: 4, mobile: 1 });
    expect(Object.fromEntries(r.landing.map((s) => [s.title, s.visits]))).toEqual({ "All tours": 2, Homepage: 1 });
    expect(Object.fromEntries(r.exit.map((s) => [s.title, s.visits]))).toEqual({ "All tours": 2, "Contact Us": 1 });
    expect(r.calendar).toMatchObject({ total: 5, visitors: 2, sessions: 3 });
    // Only one of A's visits is in this period, and it is not the first.
    const wed = await websiteAnalytics(actor, custom("2026-05-06", "2026-05-06"), "day");
    expect(wed.now).toMatchObject({ views: 1, visitors: 1, newVisitors: 0, returningVisitors: 1 });
  });

  it("applies every filter to the figures", async () => {
    await sample();
    const { actor } = await makeStaff(["admin"]);
    const views = async (more: object) =>
      (await websiteAnalytics(actor, custom("2026-05-01", "2026-05-31", more), "day")).now.views;
    expect(await views({ locale: "ar" })).toBe(1);
    expect(await views({ device: "desktop" })).toBe(4);
    expect(await views({ source: "search" })).toBe(3);
    expect(await views({ page: "category:tours" })).toBe(3);
    expect(await views({ type: "home" })).toBe(1);
    expect(await views({ type: "category", locale: "en", source: "direct" })).toBe(1);
  });

  it("sorts content, lists pages nobody opened and exports CSV", async () => {
    await sample();
    const { actor } = await makeStaff(["admin"]);
    const f = custom("2026-05-01", "2026-05-31");
    const most = await contentReport(actor, f, "most");
    expect(most[0]).toMatchObject({
      title: "All tours",
      views: 3,
      visitors: 2,
      languages: [
        { locale: "en", views: 2 },
        { locale: "ar", views: 1 },
      ],
    });
    expect((await contentReport(actor, f, "least"))[0]!.views).toBe(0);
    expect((await contentReport(actor, f, "recent"))[0]!.title).toBe("All tours");
    expect(await contentReportCsv(actor, f, "most")).toMatch(/^Title,Content type.+\r\nAll tours,Category or list page,3,2,/);
  });

  it("is closed to staff without the permission", async () => {
    const { actor } = await makeStaff(["booking_manager"]);
    const f = readFilters({});
    await expect(websiteAnalytics(actor, f, "day")).rejects.toBeInstanceOf(AuthorizationError);
    await expect(contentReport(actor, f, "most")).rejects.toBeInstanceOf(AuthorizationError);
    const marketing = await makeStaff(["marketing_manager"]);
    await expect(saveRetention(marketing.actor, 6)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("deletes views after the retention period, from the daily job", async () => {
    const { actor } = await makeStaff(["admin"]);
    await browser().open("/en", "2025-01-10T10:00:00Z");
    await browser().open("/en", "2026-05-04T10:00:00Z");
    expect(await retentionMonths()).toBe(25);
    expect(await purgeOldPageViews(new Date("2026-05-05T10:00:00Z"))).toBe(0);
    await saveRetention(actor, 13);
    expect(await purgeOldPageViews(new Date("2026-05-05T10:00:00Z"))).toBe(1);
    await expect(saveRetention(actor, 999)).rejects.toThrow("listed periods");
    const res = await cron(
      new Request("http://localhost/api/cron/departures", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(await res.json()).toHaveProperty("pageViewsDeleted");
    await db.companySetting.deleteMany({ where: { key: "analytics.retentionMonths" } });
  });
});

describe("dates and sources", () => {
  it("works out each period", () => {
    const t = "2026-03-15";
    expect(rangeDates("yesterday", t)).toEqual({ from: "2026-03-14", to: "2026-03-14" });
    expect(rangeDates("7d", t)).toEqual({ from: "2026-03-09", to: t });
    expect(rangeDates("lastmonth", t)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(rangeDates("month", t)).toEqual({ from: "2026-03-01", to: t });
    expect(rangeDates("year", t)).toEqual({ from: "2026-01-01", to: t });
    expect(previousPeriod({ from: "2026-03-09", to: t })).toEqual({ from: "2026-03-02", to: "2026-03-08" });
    expect(readFilters({ range: "custom", from: "2026-03-10", to: "2026-03-01" }, t)).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-10",
    });
    expect(readFilters({ range: "nope", type: "x", page: "a' OR 1=1", device: "tv" }, t)).toEqual({
      range: "30d",
      from: "2026-02-14",
      to: t,
      type: undefined,
      page: undefined,
      locale: undefined,
      device: undefined,
      source: undefined,
    });
  });

  it("names traffic sources and devices", () => {
    const from = (referrer: string, medium?: string) => classifySource({ referrer, medium, ownHosts }).src;
    expect(from("")).toBe("direct");
    expect(from("http://localhost:3000/en")).toBe("direct");
    expect(from("https://www.google.com.eg/")).toBe("search");
    expect(from("https://yandex.ru/")).toBe("search");
    expect(from("https://mail.google.com/")).toBe("referral");
    expect(from("https://t.co/abc")).toBe("social");
    expect(from("https://www.tripadvisor.com/")).toBe("referral");
    expect(from("https://www.google.com/", "cpc")).toBe("campaign");
    expect(deviceOf(PHONE)).toBe("mobile");
    expect(deviceOf("Mozilla/5.0 (Linux; Android 14; SM-X710) Chrome/140 Safari/537.36")).toBe("tablet");
    expect(isBot(UA)).toBe(false);
    expect(isBot("curl/8.0")).toBe(true);
  });
});

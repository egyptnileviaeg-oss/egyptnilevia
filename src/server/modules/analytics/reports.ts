import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { isLocale, localeInfo } from "@/i18n/config";
import { db } from "@/server/db";
import { addDays, cairoDate, isDate } from "@/server/modules/booking/time";
import { toCsv } from "@/server/modules/booking/staff-edit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { bookingTitles, isPageType, pageInventory, PAGE_TYPES, type PageType } from "./pages";
import { SOURCES, type Source } from "./visitor";

/**
 * Figures for Dashboard → Website Analytics (D-075), computed from `page_view` on request. Every number is
 * a count of recorded views from visitors who allowed statistics; nothing is estimated or scaled up.
 * Days are Cairo calendar days; weeks start on Monday.
 */
export const RANGES = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  month: "This month",
  lastmonth: "Last month",
  year: "This year",
  custom: "Custom dates",
} as const;
export type Range = keyof typeof RANGES;
export const DEVICES = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet" } as const;
export type Device = keyof typeof DEVICES;

export type Filters = {
  range: Range;
  from: string;
  to: string;
  type?: PageType;
  page?: string;
  locale?: string;
  device?: Device;
  source?: Source;
};

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export function rangeDates(range: Exclude<Range, "custom">, today: string): { from: string; to: string } {
  const monthStart = `${today.slice(0, 7)}-01`;
  switch (range) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "month":
      return { from: monthStart, to: today };
    case "lastmonth": {
      const to = addDays(monthStart, -1);
      return { from: `${to.slice(0, 7)}-01`, to };
    }
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

/** Reads filters from the address; anything unknown is ignored. */
export function readFilters(sp: Raw, today = cairoDate(new Date())): Filters {
  const from = one(sp.from);
  const to = one(sp.to);
  const asked = one(sp.range);
  let range: Range = asked && Object.hasOwn(RANGES, asked) ? (asked as Range) : "30d";
  let dates: { from: string; to: string };
  if (range === "custom" && from && to && isDate(from) && isDate(to)) {
    dates = from <= to ? { from, to } : { from: to, to: from };
    // At most three years, longer than any retention period.
    if (addDays(dates.from, 1096) < dates.to) dates.from = addDays(dates.to, -1096);
  } else {
    if (range === "custom") range = "30d";
    dates = rangeDates(range as Exclude<Range, "custom">, today);
  }
  const type = one(sp.type);
  const locale = one(sp.locale);
  const device = one(sp.device);
  const source = one(sp.source);
  const page = one(sp.page);
  return {
    range,
    ...dates,
    type: isPageType(type) ? type : undefined,
    page: page && /^[a-z]+:[\w-]{1,70}$/.test(page) ? page : undefined,
    locale: isLocale(locale) ? locale : undefined,
    device: device && Object.hasOwn(DEVICES, device) ? (device as Device) : undefined,
    source: source && Object.hasOwn(SOURCES, source) ? (source as Source) : undefined,
  };
}

/** The filters as address parameters (without defaults). */
export function filterParams(f: Filters): Record<string, string | undefined> {
  return {
    range: f.range === "30d" ? undefined : f.range,
    from: f.range === "custom" ? f.from : undefined,
    to: f.range === "custom" ? f.to : undefined,
    type: f.type,
    page: f.page,
    locale: f.locale,
    device: f.device,
    source: f.source,
  };
}

function conditions(f: Filters, dates: { from: string; to: string } | null = f): Prisma.Sql {
  const all = [Prisma.sql`1 = 1`];
  if (dates) all.push(Prisma.sql`v.day BETWEEN ${dates.from} AND ${dates.to}`);
  if (f.type) all.push(Prisma.sql`v.pageType = ${f.type}`);
  if (f.page) all.push(Prisma.sql`v.pageKey = ${f.page}`);
  if (f.locale) all.push(Prisma.sql`v.locale = ${f.locale}`);
  if (f.device) all.push(Prisma.sql`v.device = ${f.device}`);
  if (f.source) all.push(Prisma.sql`v.source = ${f.source}`);
  return Prisma.join(all, " AND ");
}

type N = bigint | number | string | null;
const n = (v: N | undefined) => Number(v ?? 0);

export type Summary = {
  views: number;
  visitors: number;
  sessions: number;
  newVisitors: number;
  returningVisitors: number;
  /** Average seconds a page was on screen, over the views where the browser reported it. */
  engagement: number | null;
  engagementViews: number;
};

async function summary(where: Prisma.Sql): Promise<Summary> {
  const [r] = await db.$queryRaw<Record<string, N>[]>`
    SELECT COUNT(*) AS views, COUNT(DISTINCT v.visitorId) AS visitors, COUNT(DISTINCT v.sessionId) AS sessions,
      COUNT(DISTINCT IF(v.isNewVisitor, v.visitorId, NULL)) AS newVisitors,
      AVG(v.engagedSeconds) AS engagement, COUNT(v.engagedSeconds) AS engagementViews
    FROM page_view v WHERE ${where}`;
  const visitors = n(r?.visitors);
  const newVisitors = n(r?.newVisitors);
  return {
    views: n(r?.views),
    visitors,
    sessions: n(r?.sessions),
    newVisitors,
    returningVisitors: visitors - newVisitors,
    engagement: r?.engagement == null ? null : Math.round(n(r.engagement)),
    engagementViews: n(r?.engagementViews),
  };
}

export const GROUPS = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" } as const;
export type Group = keyof typeof GROUPS;
export type Bucket = { key: string; views: number; visitors: number };

const monday = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
const bucketOf = (d: string, g: Group) =>
  g === "day" ? d : g === "week" ? monday(d) : g === "month" ? d.slice(0, 7) : d.slice(0, 4);

export function defaultGroup(f: { from: string; to: string }): Group {
  const days = (Date.parse(f.to) - Date.parse(f.from)) / 86_400_000;
  return days <= 62 ? "day" : days <= 183 ? "week" : "month";
}

/** Views and visitors per day, week, month or year; empty periods are kept as zero. */
async function trend(f: Filters, group: Group): Promise<Bucket[]> {
  const key = {
    day: Prisma.sql`DATE_FORMAT(v.day, '%Y-%m-%d')`,
    week: Prisma.sql`DATE_FORMAT(DATE_SUB(v.day, INTERVAL WEEKDAY(v.day) DAY), '%Y-%m-%d')`,
    month: Prisma.sql`DATE_FORMAT(v.day, '%Y-%m')`,
    year: Prisma.sql`DATE_FORMAT(v.day, '%Y')`,
  }[group];
  const rows = await db.$queryRaw<{ k: string; views: N; visitors: N }[]>`
    SELECT ${key} AS k, COUNT(*) AS views, COUNT(DISTINCT v.visitorId) AS visitors
    FROM page_view v WHERE ${conditions(f)} GROUP BY k`;
  const found = new Map(rows.map((r) => [r.k, r]));
  const out = new Map<string, Bucket>();
  for (let d = f.from; d <= f.to; d = addDays(d, 1)) {
    const k = bucketOf(d, group);
    if (!out.has(k)) out.set(k, { key: k, views: n(found.get(k)?.views), visitors: n(found.get(k)?.visitors) });
  }
  return [...out.values()];
}

export type Share = { key: string; label: string; views: number; sessions: number };
type Traffic = { source: Source; referrerHost: string | null; device: Device; browser: string; views: N; sessions: N };

/** Sources, referring sites, devices and browsers from one pass: all four stay the same during a session. */
async function traffic(f: Filters) {
  const rows = await db.$queryRaw<Traffic[]>`
    SELECT s.source, s.referrerHost, s.device, s.browser, COUNT(*) AS sessions, SUM(s.views) AS views
    FROM (
      SELECT MAX(v.source) AS source, MAX(v.referrerHost) AS referrerHost, MAX(v.device) AS device,
        MAX(v.browser) AS browser, COUNT(*) AS views
      FROM page_view v WHERE ${conditions(f)} GROUP BY v.sessionId
    ) s GROUP BY s.source, s.referrerHost, s.device, s.browser`;
  const by = (column: "source" | "referrerHost" | "device" | "browser", name: (k: string) => string): Share[] => {
    const out = new Map<string, Share>();
    for (const r of rows) {
      const key = r[column];
      if (!key) continue;
      const x = out.get(key) ?? { key, label: name(key), views: 0, sessions: 0 };
      x.views += n(r.views);
      x.sessions += n(r.sessions);
      out.set(key, x);
    }
    return [...out.values()].sort((a, b) => b.sessions - a.sessions || b.views - a.views).slice(0, 12);
  };
  return {
    sources: by("source", (k) => SOURCES[k as Source] ?? k),
    referrers: by("referrerHost", (k) => k),
    devices: by("device", (k) => DEVICES[k as Device] ?? k),
    browsers: by("browser", (k) => k),
  };
}

function languageViews(rows: readonly ContentRow[]) {
  const out = new Map<string, number>();
  for (const l of rows.flatMap((r) => r.languages)) out.set(l.locale, (out.get(l.locale) ?? 0) + l.views);
  return [...out]
    .map(([key, views]) => ({ key, label: isLocale(key) ? localeInfo[key].englishName : key, views }))
    .sort((a, b) => b.views - a.views);
}

/** First or last page of each visit. A visit still going on has its latest page as exit page for now. */
async function edgePages(f: Filters, edge: "landing" | "exit") {
  const is =
    edge === "landing"
      ? Prisma.sql`v.isEntry = 1`
      : Prisma.sql`v.id IN (SELECT MAX(id) FROM page_view WHERE day >= ${f.from} GROUP BY sessionId)`;
  return db.$queryRaw<{ k: string; title: string; c: N }[]>`
    SELECT v.pageKey AS k, MAX(v.title) AS title, COUNT(*) AS c
    FROM page_view v WHERE ${conditions(f)} AND ${is}
    GROUP BY v.pageKey ORDER BY c DESC, k LIMIT 10`;
}

export type ContentRow = {
  pageKey: string;
  type: PageType;
  title: string;
  views: number;
  visitors: number;
  lastAt: Date | null;
  languages: { locale: string; views: number }[];
  /** False when the page has been unpublished or deleted since. */
  published: boolean;
};

async function contentRows(f: Filters): Promise<ContentRow[]> {
  const where = conditions(f);
  const [counts, languages, inventory] = await Promise.all([
    db.$queryRaw<{ k: string; type: PageType; title: string; views: N; visitors: N; lastAt: Date }[]>`
      SELECT v.pageKey AS k, MAX(v.pageType) AS type, MAX(v.title) AS title, COUNT(*) AS views,
        COUNT(DISTINCT v.visitorId) AS visitors, MAX(v.at) AS lastAt
      FROM page_view v WHERE ${where} GROUP BY v.pageKey`,
    db.$queryRaw<{ k: string; locale: string; views: N }[]>`
      SELECT v.pageKey AS k, v.locale AS locale, COUNT(*) AS views
      FROM page_view v WHERE ${where} GROUP BY v.pageKey, v.locale ORDER BY views DESC`,
    pageInventory(),
  ]);
  const byPage = new Map<string, { locale: string; views: number }[]>();
  for (const l of languages) {
    const list = byPage.get(l.k) ?? [];
    list.push({ locale: l.locale, views: n(l.views) });
    byPage.set(l.k, list);
  }
  const known = new Map(inventory.map((i) => [i.pageKey, i]));
  const forms = await bookingTitles(counts.filter((c) => c.type === "booking").map((c) => c.k.slice(8)));
  const rows = counts.map((c): ContentRow => {
    const item = known.get(c.k);
    return {
      pageKey: c.k,
      type: item?.pageType ?? c.type,
      title: item?.title ?? forms.get(c.k) ?? c.title,
      views: n(c.views),
      visitors: n(c.visitors),
      lastAt: c.lastAt,
      languages: byPage.get(c.k) ?? [],
      published: !!item || c.type === "booking",
    };
  });
  const seen = new Set(rows.map((r) => r.pageKey));
  for (const i of inventory)
    if (!seen.has(i.pageKey) && (!f.type || f.type === i.pageType) && (!f.page || f.page === i.pageKey))
      rows.push({
        pageKey: i.pageKey,
        type: i.pageType,
        title: i.title,
        views: 0,
        visitors: 0,
        lastAt: null,
        languages: [],
        published: true,
      });
  return rows;
}

export const SORTS = { most: "Highest views", least: "Lowest views", recent: "Most recently viewed", title: "Title" } as const;
export type Sort = keyof typeof SORTS;
export function sortRows(rows: readonly ContentRow[], sort: Sort): ContentRow[] {
  const time = (r: ContentRow) => r.lastAt?.getTime() ?? 0;
  const byTitle = (a: ContentRow, b: ContentRow) => a.title.localeCompare(b.title);
  return [...rows].sort(
    {
      most: (a: ContentRow, b: ContentRow) => b.views - a.views || byTitle(a, b),
      least: (a: ContentRow, b: ContentRow) => a.views - b.views || byTitle(a, b),
      recent: (a: ContentRow, b: ContentRow) => time(b) - time(a) || byTitle(a, b),
      title: byTitle,
    }[sort],
  );
}

/** The period of the same length just before, for the "up or down" marks. */
export function previousPeriod(f: { from: string; to: string }) {
  const days = Math.round((Date.parse(f.to) - Date.parse(f.from)) / 86_400_000) + 1;
  return { from: addDays(f.from, -days), to: addDays(f.from, -1) };
}

export async function websiteAnalytics(actor: StaffActor, f: Filters, group: Group) {
  authorize(actor, "analytics:view");
  const today = cairoDate(new Date());
  const before = previousPeriod(f);
  // Three steps, so a long report never holds every database connection the website needs.
  const [now, previous, first] = await Promise.all([
    summary(conditions(f)),
    summary(conditions(f, before)),
    db.pageView.aggregate({ _min: { day: true } }),
  ]);
  const [calendar, buckets, sessions] = await Promise.all([
    db.$queryRaw<Record<string, N>[]>`
      SELECT COUNT(*) AS total, SUM(v.day = ${today}) AS today, SUM(v.day >= ${monday(today)}) AS week,
        SUM(v.day >= ${`${today.slice(0, 7)}-01`}) AS month, SUM(v.day >= ${`${today.slice(0, 4)}-01-01`}) AS year,
        COUNT(DISTINCT v.visitorId) AS visitors, COUNT(DISTINCT v.sessionId) AS sessions
      FROM page_view v WHERE ${conditions(f, null)}`,
    trend(f, group),
    traffic(f),
  ]);
  const rows = await contentRows(f);
  const [landing, exit] = await Promise.all([edgePages(f, "landing"), edgePages(f, "exit")]);
  const title = new Map(rows.map((r) => [r.pageKey, r.title]));
  const edge = (list: { k: string; title: string; c: N }[]) =>
    list.map((r) => ({ pageKey: r.k, title: title.get(r.k) ?? r.title, visits: n(r.c) }));
  const c = calendar[0]!;
  const recordedFrom = first._min.day?.toISOString().slice(0, 10) ?? null;
  return {
    now,
    // Comparing with days before counting began would show growth that did not happen.
    previous: recordedFrom && recordedFrom <= before.from ? previous : null,
    calendar: {
      today: n(c.today),
      week: n(c.week),
      month: n(c.month),
      year: n(c.year),
      total: n(c.total),
      visitors: n(c.visitors),
      sessions: n(c.sessions),
    },
    recordedFrom,
    buckets,
    rows,
    ...sessions,
    languages: languageViews(rows),
    landing: edge(landing),
    exit: edge(exit),
  };
}

export async function contentReport(actor: StaffActor, f: Filters, sort: Sort) {
  authorize(actor, "analytics:view");
  return sortRows(await contentRows(f), sort);
}

export async function contentReportCsv(actor: StaffActor, f: Filters, sort: Sort) {
  const rows = await contentReport(actor, f, sort);
  return toCsv(
    ["Title", "Content type", "Views", "Unique visitors", "Last viewed (UTC)", "Languages", "Page key"],
    rows.map((r) => [
      r.title,
      PAGE_TYPES[r.type],
      r.views,
      r.visitors,
      r.lastAt?.toISOString() ?? "",
      r.languages.map((l) => `${l.locale}: ${l.views}`).join("; "),
      r.pageKey,
    ]),
  );
}

/** Pages offered in the "Page" filter: those with views in the period, most viewed first. */
export const pageOptions = (rows: readonly ContentRow[]) =>
  sortRows(rows, "most")
    .filter((r) => r.views > 0)
    .slice(0, 200)
    .map((r) => ({ value: r.pageKey, label: r.title }));

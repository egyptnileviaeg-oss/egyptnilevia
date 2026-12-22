import { Eye, Hourglass, MousePointerClick, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PAGE_TYPES } from "@/server/modules/analytics/pages";
import {
  defaultGroup,
  filterParams,
  GROUPS,
  type Group,
  pageOptions,
  readFilters,
  sortRows,
  websiteAnalytics,
} from "@/server/modules/analytics/reports";
import { RETENTION_CHOICES, retentionMonths } from "@/server/modules/analytics/retention";
import { requireStaff } from "@/server/modules/auth/session";
import { cairoDate } from "@/server/modules/booking/time";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { card, PageHeader, secondaryLink, StatTile, str, tableWrap, td, th } from "../ui";
import { AnalyticsFilters } from "./AnalyticsFilters";
import { address, Bars, BASE, duration, filterFields, num, Panel, reportLink, shareBars, TopContent } from "./parts";
import { RetentionForm } from "./RetentionForm";
import { TrendChart } from "./TrendChart";

export const metadata: Metadata = { title: "Website Analytics & Content Views" };

const change = (now: number, before: number | undefined) =>
  before ? Math.round(((now - before) / before) * 100) : null;

const monthNames = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const dayNames = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayLabel = (d: string) => dayNames.format(new Date(`${d}T00:00:00Z`));
function bucketLabel(key: string, group: Group) {
  if (group === "year") return key;
  if (group === "month") return monthNames.format(new Date(`${key}-01T00:00:00Z`));
  return group === "week" ? `Week of ${dayLabel(key)}` : dayLabel(key);
}

/** What visitors look at on the public website (D-075). Bookings have their own Analytics page. */
export default async function WebsiteAnalyticsPage({ searchParams }: PageProps<"/dashboard/website-analytics">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "analytics:view")) return <NoAccess />;
  const sp = await searchParams;
  const f = readFilters(sp);
  const asked = str(sp.group);
  const group = asked && Object.hasOwn(GROUPS, asked) ? (asked as Group) : defaultGroup(f);
  const [a, months] = await Promise.all([websiteAnalytics(actor, f, group), retentionMonths()]);
  const params = filterParams(f);
  const ranked = sortRows(a.rows, "most");
  const least = sortRows(
    a.rows.filter((r) => r.published && ["tour", "excursion", "cruise", "article", "guide", "destination"].includes(r.type)),
    "least",
  );
  const points = a.buckets.map((b) => ({ ...b, label: bucketLabel(b.key, group) }));
  const period = f.from === f.to ? dayLabel(f.from) : `${dayLabel(f.from)} to ${dayLabel(f.to)}`;
  const filtered = !!(f.type || f.page || f.locale || f.device || f.source);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Website Analytics & Content Views"
        description="What visitors look at on the website. Only visitors who allowed statistics cookies are counted, so real traffic is higher."
        actions={
          <>
            <Link href={address(`${BASE}/content`, params)} className={secondaryLink}>
              Content report
            </Link>
            {filtered && (
              <Link
                href={address(BASE, { range: params.range, from: params.from, to: params.to })}
                className={secondaryLink}
              >
                Clear filters
              </Link>
            )}
          </>
        }
      />
      <AnalyticsFilters
        key={JSON.stringify(params)}
        base={BASE}
        fields={filterFields(f, pageOptions(a.rows))}
        from={f.from}
        to={f.to}
        today={cairoDate(new Date())}
      />
      {!a.recordedFrom ? (
        <p className={`${card} p-4 text-sm text-grey-700`}>
          No page views have been recorded yet. Counting starts with the first visitor who allows statistics cookies.
        </p>
      ) : (
        a.recordedFrom > f.from && (
          <p className="text-sm text-grey-500">
            {`Counting began on ${dayLabel(a.recordedFrom)}. Earlier days show zero because nothing was recorded.`}
          </p>
        )
      )}

      <section aria-labelledby="period" className="flex flex-col gap-3">
        <h2 id="period" className="text-sm font-semibold text-admin-900">
          {period}
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Page views"
            value={num(a.now.views)}
            icon={Eye}
            tone="teal"
            trend={change(a.now.views, a.previous?.views)}
          />
          <StatTile
            label="Unique visitors"
            value={num(a.now.visitors)}
            icon={Users}
            tone="blue"
            trend={change(a.now.visitors, a.previous?.visitors)}
          />
          <StatTile
            label="Sessions"
            value={num(a.now.sessions)}
            icon={MousePointerClick}
            tone="violet"
            trend={change(a.now.sessions, a.previous?.sessions)}
          />
          <StatTile
            label="Average time on page"
            value={duration(a.now.engagement)}
            hint={`measured on ${num(a.now.engagementViews)} views`}
            icon={Hourglass}
            tone="ivory"
          />
        </dl>
      </section>

      <section aria-labelledby="calendar" className={`${card} p-4`}>
        <h2 id="calendar" className="text-sm font-semibold text-admin-900">
          Page views at a glance
        </h2>
        <p className="mt-0.5 text-xs text-grey-500">
          These do not change with the period. Weeks start on Monday, Cairo time.
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 lg:grid-cols-7">
          {(
            [
              ["Views today", a.calendar.today],
              ["Views this week", a.calendar.week],
              ["Views this month", a.calendar.month],
              ["Views this year", a.calendar.year],
              ["Total page views", a.calendar.total],
              ["Total unique visitors", a.calendar.visitors],
              ["Total sessions", a.calendar.sessions],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-grey-500">{label}</dt>
              <dd className="text-xl font-semibold text-admin-900 tabular-nums">{num(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="trend" className={`${card} p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="trend" className="text-sm font-semibold text-admin-900">
            Page views and visitors over time
          </h2>
          <nav aria-label="Group by" className="flex rounded-lg border border-admin-line p-0.5 text-sm">
            {(Object.keys(GROUPS) as Group[]).map((g) => (
              <Link
                key={g}
                href={address(BASE, { ...params, group: g })}
                scroll={false}
                aria-current={g === group ? "true" : undefined}
                className="rounded-md px-2.5 py-1 text-grey-700 hover:bg-admin-soft aria-[current=true]:bg-admin-900 aria-[current=true]:text-white"
              >
                {GROUPS[g]}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-3">
          <TrendChart
            points={points}
            label={`Line chart of page views and unique visitors, ${period}. The table below has the same figures.`}
          />
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-admin-teal-ink">Show as table</summary>
          <div className={`${tableWrap} mt-2 max-h-96`} tabIndex={0} role="region" aria-label="Page views over time">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>Period</th>
                  <th className={`${th} text-end`}>Page views</th>
                  <th className={`${th} text-end`}>Unique visitors</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.key}>
                    <td className={td}>{p.label}</td>
                    <td className={`${td} text-end tabular-nums`}>{num(p.views)}</td>
                    <td className={`${td} text-end tabular-nums`}>{num(p.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {(
          [
            ["Most viewed tours", "tour"],
            ["Most viewed excursions", "excursion"],
            ["Most viewed Nile cruises", "cruise"],
            ["Most viewed pages", undefined],
          ] as const
        ).map(([title, type]) => (
          <Panel key={title} title={title} note="Page views, top 10" link={reportLink(f, { type: type ?? f.type })}>
            <TopContent rows={type ? ranked.filter((r) => r.type === type) : ranked} filters={f} />
          </Panel>
        ))}
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Traffic sources" note="Sessions">
          <Bars rows={shareBars(a.sources)} unit="sessions" share />
        </Panel>
        <Panel title="Referring websites" note="Sessions that came from a link">
          <Bars rows={shareBars(a.referrers)} unit="sessions" />
        </Panel>
        <Panel title="New and returning visitors" note="Unique visitors">
          <Bars
            unit="unique visitors"
            share
            rows={
              a.now.visitors
                ? [
                    { key: "new", label: "New", value: a.now.newVisitors },
                    { key: "returning", label: "Returning", value: a.now.returningVisitors },
                  ]
                : []
            }
          />
        </Panel>
        <Panel title="Devices" note="Sessions">
          <Bars rows={shareBars(a.devices)} unit="sessions" share />
        </Panel>
        <Panel title="Browsers" note="Sessions">
          <Bars rows={shareBars(a.browsers)} unit="sessions" share />
        </Panel>
        <Panel title="Languages" note="Page views">
          <Bars
            rows={a.languages.map((l) => ({ key: l.key, label: l.label, value: l.views }))}
            unit="page views"
            share
          />
        </Panel>
        <Panel title="Landing pages" note="Where visits start">
          <Bars rows={a.landing.map((r) => ({ key: r.pageKey, label: r.title, value: r.visits }))} unit="sessions" />
        </Panel>
        <Panel title="Exit pages" note="The last page of a visit">
          <Bars rows={a.exit.map((r) => ({ key: r.pageKey, label: r.title, value: r.visits }))} unit="sessions" />
        </Panel>
        <Panel
          title="Least viewed content"
          note="Published content, lowest views first"
          link={reportLink(f, { sort: "least" })}
        >
          <Bars rows={least.slice(0, 10).map((r) => ({ key: r.pageKey, label: r.title, value: r.views, tag: PAGE_TYPES[r.type] }))} unit="page views" />
        </Panel>
      </div>

      <details className={`${card} p-4 text-sm text-grey-700`}>
        <summary className="cursor-pointer font-semibold text-admin-900">How these numbers are measured</summary>
        <ul className="mt-3 list-disc space-y-1.5 ps-5">
          <li>Every figure is counted, never estimated. Visitors who refuse statistics cookies are not counted at all.</li>
          <li>A page view is a page shown on screen. Opening the same page again within 5 seconds counts once.</li>
          <li>A unique visitor is one browser. The same person on a phone and a laptop counts as two.</li>
          <li>A session ends after 30 minutes without a new page.</li>
          <li>Time on page counts only while the page is visible, up to 30 minutes, and only when the browser reports it.</li>
          <li>Direct means that the browser sent no referring website. Some apps and private browsing hide it.</li>
          <li>Known bots and signed-in staff are left out.</li>
          <li>Bounce rate, visitor country, age and interests are not measured, so they are not shown.</li>
          <li>No names, emails or IP addresses are stored with page views.</li>
        </ul>
        <div className="mt-4 border-t border-admin-line pt-4">
          {hasPermission(actor.permissions, "settings:manage") ? (
            <RetentionForm months={months} choices={[...RETENTION_CHOICES]} />
          ) : (
            <p>{`Page views are deleted after ${months} months.`}</p>
          )}
        </div>
      </details>
    </div>
  );
}

import { CalendarCheck, Clock, Inbox, MessageSquare, PlaneTakeoff, Star, Users, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { Alert } from "@/components/ui/Feedback";
import { StatusPill } from "@/components/ui/States";
import { describeUserAgent } from "@/lib/user-agent";
import { recentSignIns } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { overviewMetrics, readPeriod } from "@/server/modules/admin/reports";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { usd } from "./bookings/labels";
import { NoAccess } from "./NoAccess";
import { overviewExtras } from "@/server/modules/admin/overview";
import {
  ActivityList,
  DepartureList,
  OverviewHero,
  PanelHead,
  panel,
  QuickTiles,
  TrendChart,
} from "./overview-parts";
import { QUICK_ACTIONS } from "./quick-actions";
import { card, secondaryLink, StatTile, str } from "./ui";

export const metadata: Metadata = { title: "Overview" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function OverviewPage({ searchParams }: PageProps<"/dashboard">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "dashboard:view")) return <NoAccess />;
  const [params, signIns] = await Promise.all([searchParams, recentSignIns(actor.userId)]);
  const period = readPeriod({ from: str(params.from), to: str(params.to) });
  const [m, x] = await Promise.all([overviewMetrics(actor, period), overviewExtras(actor, period)]);
  const hasMetrics = m.bookings || m.enquiries || m.reviews;
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor.permissions, p);
  const quick = [
    ...QUICK_ACTIONS.filter((a) => can(a.permission)),
    ...(can("content:edit")
      ? [{ label: "Write a blog post", href: "/dashboard/content/articles", icon: "blog" }]
      : []),
    ...(can("report:view")
      ? [{ label: "View analytics", href: "/dashboard/analytics", icon: "reports" }]
      : []),
  ];
  const heroActions = [
    ...(can("booking:view") ? [{ label: "Open bookings", href: "/dashboard/bookings" }] : []),
    ...quick.slice(0, 1),
  ];
  const spark = (k: "bookings" | "travellers" | "value") => x.trend?.points.map((p) => p[k]);
  return (
    <div className="flex flex-col gap-6">
      <OverviewHero name={actor.name} actions={heroActions}>
        Figures come straight from bookings, enquiries and reviews. Dates are Cairo time.
      </OverviewHero>
      {params.twoFactor === "enabled" && (
        <Alert tone="success">Two-factor authentication is on. You will need a code at every sign-in.</Alert>
      )}
      {hasMetrics && (
        <section aria-labelledby="now" className="flex flex-col gap-3">
          <h2 id="now" className="flex items-center gap-2 text-[1.05rem] font-semibold text-admin-900">
            <span
              aria-hidden
              className="size-2 rounded-full bg-warning-600 shadow-[0_0_0_4px_rgb(217_119_6/0.15)]"
            />
            Needs attention
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {m.bookings && (
              <StatTile
                icon={Clock}
                label="Booking requests to confirm"
                value={m.bookings.pending}
                href="/dashboard/bookings?status=PENDING"
              />
            )}
            {m.bookings && (
              <StatTile
                icon={PlaneTakeoff}
                tone="teal"
                label="Bookings travelling in the next 7 days"
                value={m.bookings.upcoming7}
                href="/dashboard/bookings/departures"
                hint={`${m.bookings.departures7} departures`}
              />
            )}
            {m.enquiries && (
              <StatTile
                icon={MessageSquare}
                tone="violet"
                label="Open enquiries"
                value={m.enquiries.open}
                href="/dashboard/enquiries"
                hint={`${m.enquiries.unassigned} not assigned`}
              />
            )}
            {m.reviews && (
              <StatTile
                icon={Star}
                tone="ivory"
                label="Reviews waiting"
                value={m.reviews.pending}
                href="/dashboard/reviews"
                hint={m.reviews.average ? `Average ${m.reviews.average} of 5` : undefined}
              />
            )}
          </dl>
        </section>
      )}
      {(m.bookings || m.enquiries) && (
        <section aria-labelledby="period" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="period" className="text-[1.05rem] font-semibold text-admin-900">
              From {period.from} to {period.to}
            </h2>
            <form action="/dashboard" data-plain className="flex flex-wrap items-end gap-2 text-sm">
              <label className="flex flex-col gap-1 text-xs font-medium text-grey-700">
                From
                <input
                  type="date"
                  name="from"
                  defaultValue={period.from}
                  className="h-9 rounded-lg border border-grey-300 bg-white px-2 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-grey-700">
                To
                <input
                  type="date"
                  name="to"
                  defaultValue={period.to}
                  className="h-9 rounded-lg border border-grey-300 bg-white px-2 text-sm"
                />
              </label>
              <button type="submit" className={secondaryLink}>
                Show
              </button>
            </form>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {m.bookings && (
              <StatTile
                icon={CalendarCheck}
                label="Bookings made"
                value={m.bookings.made}
                trend={x.trend?.change.bookings}
                spark={spark("bookings")}
                hint={`${m.bookings.byStatus.CANCELLED ?? 0} cancelled`}
              />
            )}
            {m.bookings && (
              <StatTile
                icon={Users}
                tone="teal"
                label="Travellers"
                value={m.bookings.travellers}
                trend={x.trend?.change.travellers}
                spark={spark("travellers")}
              />
            )}
            {m.value && (
              <StatTile
                icon={Wallet}
                tone="violet"
                label="Booking value"
                value={usd(m.value.booked, m.value.currency)}
                trend={x.trend?.change.value}
                spark={spark("value")}
                hint={`Average ${usd(m.value.average, m.value.currency)}`}
              />
            )}
            {m.enquiries && (
              <StatTile icon={Inbox} tone="ivory" label="Enquiries received" value={m.enquiries.received} />
            )}
          </dl>
        </section>
      )}
      {(x.trend || x.departures) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {x.trend && (
            <section aria-labelledby="chart" className={`${panel} flex flex-col gap-4`}>
              <PanelHead
                id="chart"
                title="Bookings overview"
                href="/dashboard/analytics"
                linkLabel="Analytics"
              />
              <TrendChart points={x.trend.points} />
            </section>
          )}
          {x.departures && (
            <section
              aria-labelledby="departures"
              className={`${panel} flex flex-col gap-4 ${x.trend ? "" : "lg:col-span-2"}`}
            >
              <PanelHead id="departures" title="Upcoming departures" href="/dashboard/bookings/departures" />
              <DepartureList rows={x.departures} />
            </section>
          )}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        {quick.length > 0 && (
          <section aria-labelledby="quick" className={`${panel} flex flex-col gap-4`}>
            <PanelHead id="quick" title="Quick actions" />
            <QuickTiles items={quick} />
          </section>
        )}
        {x.activity && (
          <section aria-labelledby="activity" className={`${panel} flex flex-col gap-4`}>
            <PanelHead id="activity" title="Recent activity" href="/dashboard/staff/activity" />
            <ActivityList rows={x.activity} />
          </section>
        )}
        {m.topProducts && m.topProducts.length > 0 && (
          <section
            aria-labelledby="top"
            className="relative isolate flex flex-col gap-4 overflow-hidden rounded-xl bg-[linear-gradient(160deg,#0b1f35,#12304a_65%,#147d80)] p-5 text-white shadow-lift"
          >
            <h2 id="top" className="text-[1.05rem] font-semibold">
              Top experiences by booking value
            </h2>
            <ol className="flex flex-col gap-2 text-sm">
              {m.topProducts.map((t, i) => (
                <li
                  key={t.title}
                  className="flex items-center gap-3 rounded-lg bg-white/[0.08] px-3 py-2 ring-1 ring-white/10"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-semibold">
                    {i + 1}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1">{t.title}</span>
                  <span className="text-white/85 tabular-nums">
                    {t.bookings} · {usd(t.value, "USD")}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <section className={`${card} p-5`}>
        <h2 className="font-semibold text-admin-900">Your access</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
          <dt className="text-grey-500">Email</dt>
          <dd>{actor.email}</dd>
          <dt className="text-grey-500">Roles</dt>
          <dd className="flex flex-wrap gap-2">
            {actor.roleKeys.map((k) => (
              <StatusPill key={k}>{k.replaceAll("_", " ")}</StatusPill>
            ))}
          </dd>
          <dt className="text-grey-500">Two-factor authentication</dt>
          <dd>
            <StatusPill tone="success">On</StatusPill>
          </dd>
          <dt className="text-grey-500">Session</dt>
          <dd>Ends 12 hours after sign-in.</dd>
        </dl>
      </section>
      <section className={`${card} p-5`}>
        <h2 className="font-semibold text-admin-900">Your recent sign-ins</h2>
        <table className="mt-4 w-full text-start text-sm">
          <thead className="text-grey-500">
            <tr>
              <th className="py-2 text-start font-medium">Time (Cairo)</th>
              <th className="py-2 text-start font-medium">Result</th>
              <th className="py-2 text-start font-medium">Device</th>
              <th className="py-2 text-start font-medium">IP address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {signIns.map((e) => {
              const device = describeUserAgent(e.userAgent);
              return (
                <tr key={e.id}>
                  <td className="py-2 tabular-nums">{when.format(e.at)}</td>
                  <td className="py-2">
                    <StatusPill tone={e.success ? "success" : "danger"}>
                      {e.success
                        ? e.reason === "TWO_FACTOR_REQUIRED"
                          ? "Password OK, code requested"
                          : "Signed in"
                        : "Failed"}
                    </StatusPill>
                  </td>
                  <td className="py-2">{device ? `${device.browser} on ${device.os}` : "Unknown"}</td>
                  <td className="py-2 tabular-nums">{e.ipAddress ?? "Unknown"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

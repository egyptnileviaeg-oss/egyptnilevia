import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/Feedback";
import { StatusPill } from "@/components/ui/States";
import { describeUserAgent } from "@/lib/user-agent";
import { recentSignIns } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { overviewMetrics, readPeriod } from "@/server/modules/admin/reports";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { usd } from "./bookings/labels";
import { NoAccess } from "./NoAccess";
import { PageHeader, secondaryLink, str } from "./ui";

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
  const m = await overviewMetrics(actor, period);
  const tile = (label: string, value: string | number, href?: string, hint?: string) => (
    <div
      key={label}
      className={cn(
        "relative rounded-lg border border-grey-200 bg-white p-4",
        href && "focus-within:ring-2 focus-within:ring-admin-800 hover:border-admin-800",
      )}
    >
      <dt className="flex items-start justify-between gap-2 text-[0.82rem] text-grey-500">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0 focus:outline-none">
            {label}
          </Link>
        ) : (
          label
        )}
        {href && <ArrowUpRight aria-hidden className="size-4 shrink-0 text-grey-500 rtl:-scale-x-100" />}
      </dt>
      <dd className="mt-2">
        <span className="block text-2xl font-semibold text-admin-900 tabular-nums">{value}</span>
        {hint && <span className="mt-1 block text-xs text-grey-500">{hint}</span>}
      </dd>
    </div>
  );
  const hasMetrics = m.bookings || m.enquiries || m.reviews;
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <PageHeader
        title={`Welcome, ${actor.name}`}
        description="Figures come straight from bookings, enquiries and reviews. Dates are Cairo time."
      />
      {params.twoFactor === "enabled" && (
        <Alert tone="success">Two-factor authentication is on. You will need a code at every sign-in.</Alert>
      )}
      {hasMetrics && (
        <section aria-labelledby="now" className="flex flex-col gap-3">
          <h2 id="now" className="font-semibold text-admin-900">
            Needs attention
          </h2>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {m.bookings &&
              tile("Booking requests to confirm", m.bookings.pending, "/dashboard/bookings?status=PENDING")}
            {m.bookings &&
              tile(
                "Bookings travelling in the next 7 days",
                m.bookings.upcoming7,
                "/dashboard/bookings/departures",
                `${m.bookings.departures7} departures`,
              )}
            {m.enquiries &&
              tile(
                "Open enquiries",
                m.enquiries.open,
                "/dashboard/enquiries",
                `${m.enquiries.unassigned} not assigned`,
              )}
            {m.reviews && tile("Reviews waiting", m.reviews.pending, "/dashboard/reviews")}
          </dl>
        </section>
      )}
      {(m.bookings || m.enquiries) && (
        <section aria-labelledby="period" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="period" className="font-semibold text-admin-900">
              From {period.from} to {period.to}
            </h2>
            <form action="/dashboard" className="flex flex-wrap items-end gap-2 text-sm">
              <label className="flex flex-col gap-1">
                From
                <input
                  type="date"
                  name="from"
                  defaultValue={period.from}
                  className="h-9 rounded-md border border-grey-300 bg-white px-2"
                />
              </label>
              <label className="flex flex-col gap-1">
                To
                <input
                  type="date"
                  name="to"
                  defaultValue={period.to}
                  className="h-9 rounded-md border border-grey-300 bg-white px-2"
                />
              </label>
              <button type="submit" className={secondaryLink}>
                Show
              </button>
            </form>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {m.bookings &&
              tile(
                "Bookings made",
                m.bookings.made,
                undefined,
                `${m.bookings.travellers} travellers · ${m.bookings.byStatus.CANCELLED ?? 0} cancelled`,
              )}
            {m.value &&
              tile(
                "Booking value",
                usd(m.value.booked, m.value.currency),
                undefined,
                "Confirmed, in progress and completed",
              )}
            {m.value && tile("Average booking", usd(m.value.average, m.value.currency))}
            {m.enquiries && tile("Enquiries received", m.enquiries.received)}
          </dl>
          {m.topProducts && m.topProducts.length > 0 && (
            <div className="rounded-lg border border-grey-200 bg-white p-4">
              <h3 className="text-sm font-medium text-admin-900">Top experiences by booking value</h3>
              <ol className="mt-2 divide-y divide-grey-200 text-sm">
                {m.topProducts.map((t) => (
                  <li key={t.title} className="flex justify-between gap-3 py-1.5">
                    <span>{t.title}</span>
                    <span className="text-grey-500 tabular-nums">
                      {t.bookings} · {usd(t.value, "USD")}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {m.reviews && (
            <p className="text-sm text-grey-500">
              {m.reviews.published} published review{m.reviews.published === 1 ? "" : "s"}
              {m.reviews.average ? `, average ${m.reviews.average} out of 5` : ""}.
            </p>
          )}
        </section>
      )}
      <section className="rounded-lg border border-grey-200 bg-white p-5">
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
      <section className="rounded-lg border border-grey-200 bg-white p-5">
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

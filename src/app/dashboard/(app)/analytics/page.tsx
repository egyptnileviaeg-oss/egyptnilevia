import { CalendarCheck, Users, XCircle, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { bookingReport, readPeriod } from "@/server/modules/admin/reports";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { usd } from "../bookings/labels";
import { NoAccess } from "../NoAccess";
import {
  card,
  inlineLink,
  PageHeader,
  StatTile,
  type Tone,
  secondaryLink,
  str,
  tableWrap,
  td,
  th,
} from "../ui";

const STAT_ICONS = [CalendarCheck, Users, XCircle, Wallet];
const STAT_TONES: Tone[] = ["blue", "teal", "violet", "ivory"];

export const metadata: Metadata = { title: "Analytics" };

type Row = Awaited<ReturnType<typeof bookingReport>>["rows"][number];
/** Whole cents from the report's 2-decimal USD string (for proportions only; money is never summed here). */
const cents = (r: { value: string }) => Math.round(Number(r.value) * 100);

/** Trends and mix from the same booking report data as Reports (booking date basis, Cairo time, USD). */
export default async function AnalyticsPage({ searchParams }: PageProps<"/dashboard/analytics">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "report:view")) return <NoAccess />;
  const sp = await searchParams;
  const period = readPeriod({ from: str(sp.from), to: str(sp.to) }, 90);
  const days = (Date.parse(period.to) - Date.parse(period.from)) / 86_400_000;
  const trendGroup = days > 62 ? "month" : "day";
  const [trend, source, country, language] = await Promise.all(
    ([trendGroup, "source", "country", "language"] as const).map((g) =>
      bookingReport(actor, period, g, "booked"),
    ),
  );
  const rows = fillBuckets(trend!.rows, period.from, period.to, trendGroup);
  const max = Math.max(1, ...rows.map((r) => cents(r)));
  const total = trend!.totals;
  const reportLink = (group: string) =>
    `/dashboard/reports?${new URLSearchParams({ group, basis: "booked", from: period.from, to: period.to })}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        description="How bookings move over time and where they come from. Dates are when the booking was made, Cairo time. Value counts confirmed, in-progress and completed bookings."
        actions={
          <Link href={reportLink(trendGroup)} className={secondaryLink}>
            Open as report
          </Link>
        }
      />
      <form action="/dashboard/analytics" className="flex flex-wrap items-end gap-2 text-sm">
        {(["from", "to"] as const).map((k) => (
          <label key={k} className="flex flex-col gap-1">
            <span className="text-xs font-medium text-grey-700">{k === "from" ? "From" : "To"}</span>
            <input
              type="date"
              name={k}
              defaultValue={period[k]}
              className="h-9 rounded-md border border-grey-300 bg-white px-2"
            />
          </label>
        ))}
        <button type="submit" className={secondaryLink}>
          Show
        </button>
      </form>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Bookings made", String(total.bookings)],
          ["Travellers", String(total.travellers)],
          ["Cancelled", String(total.cancelled)],
          ["Booking value", usd(total.value, "USD")],
        ].map(([label, value], i) => (
          <StatTile key={label} label={label!} value={value} icon={STAT_ICONS[i]!} tone={STAT_TONES[i]} />
        ))}
      </dl>

      <section aria-labelledby="trend" className={`${card} p-4`}>
        <h2 id="trend" className="text-sm font-semibold text-admin-900">
          Booking value by {trendGroup}, {period.from} to {period.to}
        </h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-grey-500">No bookings in this period.</p>
        ) : (
          <>
            <div
              aria-hidden
              className="mt-4 flex h-48 items-end justify-around gap-0.5 border-b border-grey-300"
            >
              {rows.map((r) => (
                <div
                  key={r.key}
                  title={`${r.label}: ${usd(r.value, "USD")} · ${r.bookings} bookings`}
                  className="group relative flex h-full max-w-12 min-w-0 flex-1 items-end justify-center hover:bg-admin-canvas"
                >
                  <div
                    className="w-full rounded-t-[4px] bg-gradient-to-t from-admin-royal to-[#3b74b8] group-hover:from-admin-teal group-hover:to-admin-teal"
                    style={{ height: `${Math.max(cents(r) > 0 ? 1 : 0, (cents(r) / max) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div aria-hidden className="mt-1 flex justify-between text-xs text-grey-500">
              <span>{rows[0]!.label}</span>
              <span>Highest {usd((max / 100).toFixed(2), "USD")}</span>
              <span>{rows.at(-1)!.label}</span>
            </div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-blue-600">Show as table</summary>
              <Breakdown rows={rows} label={trendGroup === "month" ? "Month" : "Day"} share={false} />
            </details>
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {(
          [
            ["Where it was booked", source!.rows, "source"],
            ["Country", country!.rows, "country"],
            ["Language", language!.rows, "language"],
          ] as const
        ).map(([label, r, group]) => (
          <section
            key={group}
            aria-label={`Bookings by ${label.toLowerCase()}`}
            className="flex min-w-0 flex-col gap-2"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-admin-900">{label}</h2>
              <Link href={reportLink(group)} className={inlineLink}>
                Full report
              </Link>
            </div>
            <Breakdown rows={r.slice(0, 8)} label={label} share totalCents={cents(total)} />
          </section>
        ))}
      </div>
    </div>
  );
}

function Breakdown({
  rows,
  label,
  share,
  totalCents = 0,
}: {
  rows: readonly Row[];
  label: string;
  share: boolean;
  totalCents?: number;
}) {
  if (rows.length === 0) return <p className="text-sm text-grey-500">No bookings in this period.</p>;
  return (
    <div className={tableWrap} tabIndex={0} role="region" aria-label={`Bookings by ${label.toLowerCase()}`}>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={th}>{label}</th>
            <th className={`${th} text-end`}>Bookings</th>
            <th className={`${th} text-end`}>Value</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pct = share && totalCents > 0 ? Math.round((cents(r) / totalCents) * 100) : null;
            return (
              <tr key={r.key}>
                <td className={td}>
                  {r.label}
                  {pct !== null && (
                    <span className="mt-1 flex items-center gap-2 text-xs text-grey-500">
                      <span className="h-1.5 flex-1 rounded-full bg-grey-100">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-admin-royal to-admin-teal"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      {pct}%
                    </span>
                  )}
                </td>
                <td className={`${td} text-end tabular-nums`}>{r.bookings}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(r.value, "USD")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Every day or month in the period, so quiet periods show as gaps rather than disappearing. */
function fillBuckets(rows: readonly Row[], from: string, to: string, group: "day" | "month"): Row[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const out: Row[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (group === "month") d.setUTCDate(1);
  while (d <= end && out.length < 400) {
    const key = d.toISOString().slice(0, group === "month" ? 7 : 10);
    out.push(byKey.get(key) ?? { key, label: key, bookings: 0, travellers: 0, cancelled: 0, value: "0.00" });
    if (group === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

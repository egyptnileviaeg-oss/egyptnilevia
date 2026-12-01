import type { Metadata } from "next";
import { bookingReport, readPeriod, REPORT_GROUPS, type ReportGroup } from "@/server/modules/admin/reports";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { usd } from "../bookings/labels";
import { NoAccess } from "../NoAccess";
import { PageHeader, secondaryLink, str, tableWrap } from "../ui";

export const metadata: Metadata = { title: "Reports" };

const GROUP_LABEL: Record<ReportGroup, string> = {
  product: "Experience",
  month: "Month",
  day: "Day",
  source: "Where it was booked",
  language: "Language",
  country: "Country",
  status: "Status",
};

export default async function ReportsPage({ searchParams }: PageProps<"/dashboard/reports">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "report:view")) return <NoAccess />;
  const sp = await searchParams;
  const group = (REPORT_GROUPS as readonly string[]).includes(str(sp.group) ?? "")
    ? (str(sp.group) as ReportGroup)
    : "product";
  const basis = str(sp.basis) === "travel" ? "travel" : "booked";
  const period = readPeriod({ from: str(sp.from), to: str(sp.to) });
  const r = await bookingReport(actor, period, group, basis);
  const qs = new URLSearchParams({ group, basis, from: period.from, to: period.to }).toString();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Booking reports"
        description="Bookings grouped the way you choose. Booking value counts confirmed, in-progress and completed bookings, in US dollars. Payment reports follow with online payment."
        actions={
          hasPermission(actor.permissions, "report:export") ? (
            <a href={`/api/dashboard/reports?${qs}`} className={secondaryLink} download>
              Export CSV
            </a>
          ) : null
        }
      />
      <form action="/dashboard/reports" className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-navy-900">Group by</span>
          <select
            name="group"
            defaultValue={group}
            className="h-10 rounded-[4px] border border-grey-300 px-3"
          >
            {REPORT_GROUPS.map((g) => (
              <option key={g} value={g}>
                {GROUP_LABEL[g]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-navy-900">Dates are</span>
          <select
            name="basis"
            defaultValue={basis}
            className="h-10 rounded-[4px] border border-grey-300 px-3"
          >
            <option value="booked">When the booking was made</option>
            <option value="travel">When they travel</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-navy-900">From</span>
          <input
            type="date"
            name="from"
            defaultValue={period.from}
            className="h-10 rounded-[4px] border border-grey-300 px-3"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-navy-900">To</span>
          <input
            type="date"
            name="to"
            defaultValue={period.to}
            className="h-10 rounded-[4px] border border-grey-300 px-3"
          />
        </label>
        <button type="submit" className="h-10 rounded-[4px] border border-navy-900 px-4 text-navy-900">
          Show
        </button>
      </form>
      <div className={tableWrap}>
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">
            Bookings by {GROUP_LABEL[group].toLowerCase()}, {period.from} to {period.to}
          </caption>
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">{GROUP_LABEL[group]}</th>
              <th className="px-4 py-3 text-end font-medium">Bookings</th>
              <th className="px-4 py-3 text-end font-medium">Travellers</th>
              <th className="px-4 py-3 text-end font-medium">Cancelled</th>
              <th className="px-4 py-3 text-end font-medium">Booking value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {r.rows.map((x) => (
              <tr key={x.key}>
                <td className="px-4 py-2.5">{x.label}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{x.bookings}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{x.travellers}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{x.cancelled}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{usd(x.value, "USD")}</td>
              </tr>
            ))}
          </tbody>
          {r.rows.length > 0 && (
            <tfoot className="border-t border-grey-200 font-semibold">
              <tr>
                <td className="px-4 py-2.5">Total</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{r.totals.bookings}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{r.totals.travellers}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{r.totals.cancelled}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{usd(r.totals.value, "USD")}</td>
              </tr>
            </tfoot>
          )}
        </table>
        {r.rows.length === 0 && <p className="p-4 text-grey-500">No bookings in this period.</p>}
      </div>
    </div>
  );
}

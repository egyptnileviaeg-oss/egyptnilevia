import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { METHOD_LABEL, revenueReport } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { usd } from "../../bookings/labels";
import { inputClass, labelText } from "../../form-bits";
import { NoAccess } from "../../NoAccess";
import { PageHeader, secondaryLink, str, tableWrap, td, th } from "../../ui";

export const metadata: Metadata = { title: "Revenue" };

export default async function RevenuePage({ searchParams }: PageProps<"/dashboard/payments/revenue">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "finance:view")) return <NoAccess />;
  const sp = await searchParams;
  const from = str(sp.from);
  const to = str(sp.to);
  const valid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const r = await revenueReport(actor, { from: valid(from), to: valid(to) });
  const canExport = hasPermission(actor.permissions, "finance:export");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Revenue"
        description="Money received and refunded by month (Cairo time) and method. Bookings by product, source and country are under Reports."
        actions={
          canExport ? (
            <a href={`/api/dashboard/payments/export?from=${r.from}&to=${r.to}`} className={secondaryLink}>
              Download CSV for the accountant
            </a>
          ) : undefined
        }
      />
      <form className="flex flex-wrap items-end gap-3" action="/dashboard/payments/revenue">
        <label className="flex flex-col gap-1">
          <span className={labelText}>From</span>
          <input type="date" name="from" defaultValue={r.from} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>To</span>
          <input type="date" name="to" defaultValue={r.to} className={inputClass} />
        </label>
        <button
          type="submit"
          className="h-10 rounded-[4px] border border-navy-900 px-4 text-sm text-navy-900"
        >
          Show
        </button>
      </form>
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className="bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Month</th>
              <th className={th}>Method</th>
              <th className={`${th} text-end`}>Payments</th>
              <th className={`${th} text-end`}>Received</th>
              <th className={`${th} text-end`}>Refunded</th>
              <th className={`${th} text-end`}>Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {r.rows.length === 0 && (
              <tr>
                <td colSpan={6} className={`${td} text-grey-500`}>
                  No money received or refunded in this period.
                </td>
              </tr>
            )}
            {r.rows.map((x) => (
              <tr key={`${x.month}-${x.method}`}>
                <td className={td}>{x.month}</td>
                <td className={td}>{METHOD_LABEL[x.method]}</td>
                <td className={`${td} text-end tabular-nums`}>{x.count}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(x.received, "USD")}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(x.refunded, "USD")}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(x.net, "USD")}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-grey-300 font-medium">
            <tr>
              <td className={td} colSpan={2}>
                Total
              </td>
              <td className={`${td} text-end tabular-nums`}>{r.totals.count}</td>
              <td className={`${td} text-end tabular-nums`}>{usd(r.totals.received, "USD")}</td>
              <td className={`${td} text-end tabular-nums`}>{usd(r.totals.refunded, "USD")}</td>
              <td className={`${td} text-end tabular-nums`}>{usd(r.totals.net, "USD")}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

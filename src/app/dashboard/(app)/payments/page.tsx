import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import {
  listPayments,
  METHOD_LABEL,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABEL,
  paymentOverview,
} from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { cairo, usd } from "../bookings/labels";
import { NoAccess } from "../NoAccess";
import { FilterTabs, inlineLink, PageHeader, Pager, SearchForm, str, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage({ searchParams }: PageProps<"/dashboard/payments">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "payment:view")) return <NoAccess />;
  const sp = await searchParams;
  const filter = { status: str(sp.status), method: str(sp.method), q: str(sp.q), page: str(sp.page) };
  const [o, list] = await Promise.all([paymentOverview(actor), listPayments(actor, filter)]);
  const cards: [string, string, string, string][] = [
    ["To check", String(o.toCheck.count), usd(o.toCheck.sum, "USD"), "/dashboard/payments/verification"],
    [
      "Received this month",
      usd(o.receivedThisMonth.sum, "USD"),
      `${o.receivedThisMonth.count} payment(s)`,
      "/dashboard/payments/revenue",
    ],
    [
      "Still owed",
      usd(o.outstanding.sum, "USD"),
      `${o.outstanding.count} booking(s)`,
      "/dashboard/payments/outstanding",
    ],
    [
      "Refunded this month",
      usd(o.refundedThisMonth.sum, "USD"),
      `${o.toReturn} cancelled booking(s) still hold money`,
      "/dashboard/payments/refunds",
    ],
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payments"
        description="Every payment from PayPal, transfers and cash, with what is still owed. Amounts in USD."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, sub, href]) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl border border-grey-200 bg-white p-5 shadow-card hover:border-admin-900"
          >
            <p className="text-sm text-grey-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-admin-900 tabular-nums">{value}</p>
            <p className="mt-1 text-sm text-grey-500">{sub}</p>
          </Link>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <FilterTabs
          label="Payment status"
          base="/dashboard/payments"
          param="status"
          current={filter.status}
          keep={{ method: filter.method, q: filter.q }}
          options={[
            { value: undefined, label: "All" },
            ...["PENDING_VERIFICATION", "COMPLETED", "REJECTED", "FAILED"].map((v) => ({
              value: v,
              label: PAYMENT_STATUS_LABEL[v],
            })),
          ]}
        />
        <FilterTabs
          label="Method"
          base="/dashboard/payments"
          param="method"
          current={filter.method}
          keep={{ status: filter.status, q: filter.q }}
          options={[
            { value: undefined, label: "All methods" },
            ...PAYMENT_METHODS.map((v) => ({ value: v, label: METHOD_LABEL[v] })),
          ]}
        />
        <SearchForm
          action="/dashboard/payments"
          value={filter.q}
          label="Booking, name or transaction reference"
          hidden={{ status: filter.status, method: filter.method }}
        />
      </div>
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className="bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Date (Cairo)</th>
              <th className={th}>Booking</th>
              <th className={th}>Method</th>
              <th className={th}>Status</th>
              <th className={`${th} text-end`}>Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.length === 0 && (
              <tr>
                <td colSpan={5} className={`${td} text-grey-500`}>
                  No payments match.
                </td>
              </tr>
            )}
            {list.rows.map((p) => (
              <tr key={p.id}>
                <td className={td}>{cairo.format(p.paidAt ?? p.createdAt)}</td>
                <td className={td}>
                  <Link href={`/dashboard/bookings/${p.booking.id}`} className={inlineLink}>
                    {p.booking.reference}
                  </Link>{" "}
                  <span className="text-grey-500">{p.booking.contactName}</span>
                </td>
                <td className={td}>{METHOD_LABEL[p.method]}</td>
                <td className={td}>{PAYMENT_STATUS_LABEL[p.status]}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(p.amount, p.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager
        base="/dashboard/payments"
        page={list.page}
        pages={list.pages}
        params={{ status: filter.status, method: filter.method, q: filter.q }}
      />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listTicketsForStaff, TICKET_STATUSES } from "@/server/modules/customer";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../enquiries/labels";
import { NoAccess } from "../NoAccess";
import { TICKET_KIND_LABEL, TICKET_STATUS_LABEL } from "./labels";

export const metadata: Metadata = { title: "Customer support" };

export default async function SupportInboxPage({ searchParams }: PageProps<"/dashboard/support">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "support:view")) return <NoAccess />;
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q : "";
  const list = await listTicketsForStaff(actor, { status, q, page: Number(sp.page) || 1 });
  const query = (extra: Record<string, string>) =>
    `/dashboard/support?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), ...extra })}`;
  const tab = (s: string | undefined, label: string, count?: number) => (
    <Link
      key={s ?? "all"}
      href={s ? `/dashboard/support?status=${s}` : "/dashboard/support"}
      aria-current={status === s ? "page" : undefined}
      className="rounded-full border border-grey-200 px-3 py-1.5 text-sm aria-[current=page]:border-navy-900 aria-[current=page]:bg-navy-900 aria-[current=page]:text-white"
    >
      {label}
      {count ? <span className="ms-1.5 tabular-nums opacity-70">{count}</span> : null}
    </Link>
  );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy-900">Customer support</h1>
        <p className="mt-1 text-grey-500">
          Requests from signed-in customers, most recent message first. Cancellation and deletion requests are
          handled here by hand; nothing is cancelled or deleted automatically.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {tab(undefined, "All")}
          {TICKET_STATUSES.map((s) => tab(s, TICKET_STATUS_LABEL[s], list.counts[s]))}
        </nav>
        <form role="search" className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="support-q" className="sr-only">
            Search by reference, subject or email
          </label>
          <input
            id="support-q"
            name="q"
            defaultValue={q}
            placeholder="Reference, subject or email"
            className="rounded-[4px] border border-grey-300 px-2.5 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-[4px] border border-navy-900 px-3 py-1.5 text-sm text-navy-900"
          >
            Search
          </button>
        </form>
      </div>
      <div className="overflow-x-auto rounded-[6px] border border-grey-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Last message (Cairo)</th>
              <th className="px-4 py-3 text-start font-medium">Request</th>
              <th className="px-4 py-3 text-start font-medium">Customer</th>
              <th className="px-4 py-3 text-start font-medium">Topic</th>
              <th className="px-4 py-3 text-start font-medium">Booking</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((r) => (
              <tr
                key={r.id}
                className={r.status === "NEW" || r.status === "OPEN" ? "font-medium" : undefined}
              >
                <td className="px-4 py-2.5 tabular-nums">{when.format(r.lastMessageAt)}</td>
                <td className="px-4 py-2.5">
                  <Link
                    href={`/dashboard/support/${r.id}`}
                    className="text-blue-600 underline-offset-2 hover:underline"
                  >
                    {r.subject}
                  </Link>
                  <span className="block font-mono text-grey-500">{r.reference}</span>
                </td>
                <td className="px-4 py-2.5">{r.customer.name}</td>
                <td className="px-4 py-2.5">{TICKET_KIND_LABEL[r.kind] ?? r.kind}</td>
                <td className="px-4 py-2.5 font-mono">{r.booking?.reference ?? "—"}</td>
                <td className="px-4 py-2.5">{TICKET_STATUS_LABEL[r.status] ?? r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && <p className="p-4 text-grey-500">No requests here.</p>}
      </div>
      {list.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {list.page > 1 && <Link href={query({ page: String(list.page - 1) })}>Previous</Link>}
          <span>
            Page {list.page} of {list.pages}
          </span>
          {list.page < list.pages && <Link href={query({ page: String(list.page + 1) })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}

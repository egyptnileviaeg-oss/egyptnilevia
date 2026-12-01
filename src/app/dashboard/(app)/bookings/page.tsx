import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { BOOKING_STATUSES, listBookings } from "@/server/modules/booking";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { BOOKING_STATUS_LABEL, cairo, day, usd } from "./labels";

export const metadata: Metadata = { title: "Bookings" };

export default async function BookingsPage({ searchParams }: PageProps<"/dashboard/bookings">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "booking:view")) return <NoAccess />;
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const page = Number(sp.page) || 1;
  const list = await listBookings(actor, { status, q, page });
  const href = (over: Record<string, string | undefined>) => {
    const params = Object.entries({ status, q, ...over }).filter((e): e is [string, string] => !!e[1]);
    return params.length ? `/dashboard/bookings?${new URLSearchParams(params)}` : "/dashboard/bookings";
  };
  const tab = (s: string | undefined, label: string, count?: number) => (
    <Link
      key={s ?? "all"}
      href={href({ status: s, page: undefined })}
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
        <h1 className="text-2xl font-semibold text-navy-900">Bookings</h1>
        <p className="mt-1 text-grey-500">
          Bookings and booking requests from the website, newest first. Requests need confirming.
        </p>
      </div>
      <form action="/dashboard/bookings" className="flex max-w-md gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <label htmlFor="booking-search" className="sr-only">
          Search bookings
        </label>
        <input
          id="booking-search"
          name="q"
          defaultValue={q}
          placeholder="Reference, name or email"
          className="w-full rounded-[4px] border border-grey-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-[4px] border border-navy-900 px-3 py-2 text-sm text-navy-900"
        >
          Search
        </button>
      </form>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {tab(undefined, "All")}
        {BOOKING_STATUSES.map((s) => tab(s, BOOKING_STATUS_LABEL[s], list.counts[s]))}
      </nav>
      <div className="overflow-x-auto rounded-[6px] border border-grey-200 bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Reference</th>
              <th className="px-4 py-3 text-start font-medium">Experience</th>
              <th className="px-4 py-3 text-start font-medium">Travel date</th>
              <th className="px-4 py-3 text-start font-medium">Lead traveller</th>
              <th className="px-4 py-3 text-end font-medium">Travellers</th>
              <th className="px-4 py-3 text-end font-medium">Total</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
              <th className="px-4 py-3 text-start font-medium">Booked (Cairo)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((b) => (
              <tr key={b.id} className={b.status === "PENDING" ? "font-medium" : undefined}>
                <td className="px-4 py-2.5 font-mono">
                  <Link
                    href={`/dashboard/bookings/${b.id}`}
                    className="text-blue-600 underline-offset-2 hover:underline"
                  >
                    {b.reference}
                  </Link>
                </td>
                <td className="px-4 py-2.5">{b.title}</td>
                <td className="px-4 py-2.5 tabular-nums">{day(b.travelDate)}</td>
                <td className="px-4 py-2.5">{b.contactName}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{b.seats}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{usd(b.total, b.currency)}</td>
                <td className="px-4 py-2.5">{BOOKING_STATUS_LABEL[b.status]}</td>
                <td className="px-4 py-2.5 tabular-nums">{cairo.format(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && <p className="p-4 text-grey-500">No bookings here yet.</p>}
      </div>
      {list.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {list.page > 1 && <Link href={href({ page: String(list.page - 1) })}>Previous</Link>}
          <span>
            Page {list.page} of {list.pages}
          </span>
          {list.page < list.pages && <Link href={href({ page: String(list.page + 1) })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}

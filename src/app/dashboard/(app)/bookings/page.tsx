import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { StatusPill } from "@/components/ui/States";
import { assignableStaff, BOOKING_STATUSES, listBookings } from "@/server/modules/booking";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { FilterTabs, inlineLink, PageHeader, Pager, primaryLink, secondaryLink, str, tableWrap } from "../ui";
import { BULK_FORM, BulkAssign } from "./BulkAssign";
import { BOOKING_STATUS_LABEL, cairo, day, usd } from "./labels";

export const metadata: Metadata = { title: "Bookings" };

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  PENDING: "warning",
  AWAITING_PAYMENT: "warning",
  CONFIRMED: "success",
  IN_PROGRESS: "info",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  REFUNDED: "neutral",
};

export default async function BookingsPage({ searchParams }: PageProps<"/dashboard/bookings">) {
  const { actor } = await requireStaff();
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor.permissions, p);
  if (!can("booking:view") && !can("booking:view_own")) return <NoAccess />;
  const sp = await searchParams;
  const filter = {
    status: str(sp.status),
    q: str(sp.q),
    from: str(sp.from),
    to: str(sp.to),
    assigned: str(sp.assigned),
    source: str(sp.source),
    departure: str(sp.departure),
    product: str(sp.product),
  };
  const list = await listBookings(actor, {
    ...filter,
    departureId: filter.departure,
    productId: filter.product,
    page: Number(sp.page) || 1,
  });
  const query = new URLSearchParams(
    Object.entries(filter).filter((e): e is [string, string] => !!e[1]),
  ).toString();
  const keep = { ...filter, status: undefined };
  const canAssign = can("booking:edit");
  const staff = canAssign ? await assignableStaff(actor) : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={can("booking:view") ? "Bookings" : "My bookings"}
        description="Newest first, or by travel date when you filter by dates. Requests need confirming."
        actions={
          <>
            {can("booking:create") && (
              <Link href="/dashboard/bookings/new" className={primaryLink}>
                New booking
              </Link>
            )}
            {can("booking:export") && (
              <a
                href={`/api/dashboard/bookings/export${query ? `?${query}` : ""}`}
                className={secondaryLink}
                download
              >
                Export CSV
              </a>
            )}
          </>
        }
      />
      <form action="/dashboard/bookings" className="flex flex-wrap items-end gap-2 text-sm">
        {filter.status && <input type="hidden" name="status" value={filter.status} />}
        {filter.departure && <input type="hidden" name="departure" value={filter.departure} />}
        {filter.product && <input type="hidden" name="product" value={filter.product} />}
        <label className="flex flex-col gap-1">
          <span className="font-medium text-admin-900">Search</span>
          <input
            name="q"
            defaultValue={filter.q}
            placeholder="Reference, name or email"
            className="h-10 w-60 rounded-md border border-grey-300 bg-white px-3"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-admin-900">Travel from</span>
          <input
            type="date"
            name="from"
            defaultValue={filter.from}
            className="h-10 rounded-md border border-grey-300 bg-white px-3"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-admin-900">Travel to</span>
          <input
            type="date"
            name="to"
            defaultValue={filter.to}
            className="h-10 rounded-md border border-grey-300 bg-white px-3"
          />
        </label>
        {can("booking:view") && (
          <label className="flex flex-col gap-1">
            <span className="font-medium text-admin-900">Handled by</span>
            <select
              name="assigned"
              defaultValue={filter.assigned ?? ""}
              className="h-10 rounded-md border border-grey-300 bg-white px-3"
            >
              <option value="">Anyone</option>
              <option value="me">Me</option>
              <option value="none">Nobody yet</option>
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="font-medium text-admin-900">Made</span>
          <select
            name="source"
            defaultValue={filter.source ?? ""}
            className="h-10 rounded-md border border-grey-300 bg-white px-3"
          >
            <option value="">Anywhere</option>
            <option value="web">On the website</option>
            <option value="dashboard">By staff</option>
          </select>
        </label>
        <button type="submit" className={secondaryLink}>
          Apply
        </button>
        {query && (
          <Link href="/dashboard/bookings" className={`${inlineLink} h-10 leading-10`}>
            Clear filters
          </Link>
        )}
      </form>
      {(filter.departure || filter.product) && (
        <p className="text-sm text-grey-500">
          Showing the bookings of one {filter.departure ? "departure" : "product"}.
        </p>
      )}
      <FilterTabs
        label="Filter by status"
        base="/dashboard/bookings"
        param="status"
        current={filter.status}
        keep={keep}
        options={[
          { value: undefined, label: "All" },
          ...BOOKING_STATUSES.map((s) => ({
            value: s,
            label: BOOKING_STATUS_LABEL[s],
            count: list.counts[s],
          })),
        ]}
      />
      {staff.length > 0 && list.rows.length > 0 && <BulkAssign staff={staff} />}
      <div className={tableWrap}>
        <table className="w-full min-w-[960px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              {canAssign && (
                <th className="w-10 px-4 py-3">
                  <span className="sr-only">Select</span>
                </th>
              )}
              <th className="px-4 py-3 text-start font-medium">Reference</th>
              <th className="px-4 py-3 text-start font-medium">Experience</th>
              <th className="px-4 py-3 text-start font-medium">Travel date</th>
              <th className="px-4 py-3 text-start font-medium">Lead traveller</th>
              <th className="px-4 py-3 text-end font-medium">Travellers</th>
              <th className="px-4 py-3 text-end font-medium">Total</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
              <th className="px-4 py-3 text-start font-medium">Handled by</th>
              <th className="px-4 py-3 text-start font-medium">Booked (Cairo)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((b) => (
              <tr key={b.id} className={b.status === "PENDING" ? "font-medium" : undefined}>
                {canAssign && (
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      name="ids"
                      value={b.id}
                      form={BULK_FORM}
                      aria-label={`Select ${b.reference}`}
                      className="size-4 accent-admin-900"
                    />
                  </td>
                )}
                <td className="px-4 py-2.5 font-mono">
                  <Link href={`/dashboard/bookings/${b.id}`} className={inlineLink}>
                    {b.reference}
                  </Link>
                  {b.source === "dashboard" && (
                    <span className="block font-sans text-xs text-grey-500">By staff</span>
                  )}
                </td>
                <td className="px-4 py-2.5">{b.title}</td>
                <td className="px-4 py-2.5 tabular-nums">
                  {day(b.travelDate)}
                  {b.startTime && <span className="block text-grey-500">{b.startTime}</span>}
                </td>
                <td className="px-4 py-2.5">{b.contactName}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{b.seats}</td>
                <td className="px-4 py-2.5 text-end tabular-nums">{usd(b.total, b.currency)}</td>
                <td className="px-4 py-2.5">
                  <StatusPill tone={STATUS_TONE[b.status] ?? "neutral"}>
                    {BOOKING_STATUS_LABEL[b.status]}
                  </StatusPill>
                </td>
                <td className="px-4 py-2.5">{b.assignedTo ?? "—"}</td>
                <td className="px-4 py-2.5 tabular-nums">{cairo.format(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && (
          <p className="p-4 text-grey-500">
            {query ? "No bookings match these filters." : "No bookings here yet."}
          </p>
        )}
      </div>
      <Pager base="/dashboard/bookings" page={list.page} pages={list.pages} params={filter} />
    </div>
  );
}

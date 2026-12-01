import Link from "next/link";
import { inlineLink, tableWrap, td, th } from "../ui";

export type DepartureListRow = {
  id: string;
  date: string;
  time: string;
  capacity: number;
  reserved: number;
  held: number;
  left: number;
  status: string;
  isOverride: boolean;
  note: string;
  bookings: number;
  productId: string;
  productCode: string;
  productTitle: string;
};

/** Read-only departures list shared by Availability and Upcoming departures. */
export function DeparturesTable({
  rows,
  linkTo,
}: {
  rows: DepartureListRow[];
  linkTo: "product" | "bookings";
}) {
  return (
    <div className={tableWrap}>
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
          <tr>
            <th className={th}>Date (Cairo)</th>
            <th className={th}>Time</th>
            <th className={th}>Product</th>
            <th className={th}>Bookings</th>
            <th className={th}>Taken / places</th>
            <th className={th}>Left</th>
            <th className={th}>Status</th>
            <th className={th}>Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-grey-200">
          {rows.map((d) => (
            <tr key={d.id} className={d.status !== "OPEN" ? "text-grey-500" : undefined}>
              <td className={`${td} tabular-nums`}>{d.date}</td>
              <td className={`${td} tabular-nums`}>{d.time}</td>
              <td className={td}>
                <Link
                  href={
                    linkTo === "product"
                      ? `/dashboard/products/${d.productId}?tab=availability`
                      : `/dashboard/bookings?departure=${d.id}`
                  }
                  className={inlineLink}
                >
                  {d.productTitle}
                </Link>
                <span className="block text-grey-500">{d.productCode}</span>
              </td>
              <td className={`${td} tabular-nums`}>{d.bookings}</td>
              <td className={`${td} tabular-nums`}>
                {d.reserved + d.held} / {d.capacity}
              </td>
              <td className={`${td} tabular-nums`}>{d.left}</td>
              <td className={td}>
                {d.status === "OPEN" ? "Open" : d.status === "CLOSED" ? "Closed" : d.status}
                {d.isOverride && <span className="block text-xs text-grey-500">Changed by hand</span>}
              </td>
              <td className={td}>{d.note || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="p-4 text-grey-500">No departures in this period.</p>}
    </div>
  );
}

export function PeriodForm({
  action,
  from,
  days,
  onlyBooked,
}: {
  action: string;
  from: string;
  days: number;
  onlyBooked?: boolean;
}) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-navy-900">From</span>
        <input
          type="date"
          name="from"
          defaultValue={from}
          className="h-10 rounded-[4px] border border-grey-300 px-3"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-navy-900">Days</span>
        <select
          name="days"
          defaultValue={String(days)}
          className="h-10 rounded-[4px] border border-grey-300 px-3"
        >
          {[7, 14, 31, 62].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {onlyBooked !== undefined && (
        <label className="flex h-10 items-center gap-2">
          <input type="checkbox" name="booked" value="1" defaultChecked={onlyBooked} /> Only with bookings
        </label>
      )}
      <button type="submit" className="h-10 rounded-[4px] border border-navy-900 px-4 text-navy-900">
        Show
      </button>
    </form>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { ENQUIRY_STATUSES, listEnquiries } from "@/server/modules/enquiries";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { STATUS_LABEL, TYPE_LABEL, when } from "./labels";

export const metadata: Metadata = { title: "Customer enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/dashboard/enquiries">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "enquiry:view")) return <NoAccess />;
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const page = Number(sp.page) || 1;
  const list = await listEnquiries(actor, { status, page });
  const tab = (s: string | undefined, label: string, count?: number) => (
    <Link
      key={s ?? "all"}
      href={s ? `/dashboard/enquiries?status=${s}` : "/dashboard/enquiries"}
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
        <h1 className="text-2xl font-semibold text-navy-900">Customer enquiries</h1>
        <p className="mt-1 text-grey-500">
          Messages and tailor-made requests sent from the website, newest first.
        </p>
      </div>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {tab(undefined, "All")}
        {ENQUIRY_STATUSES.map((s) => tab(s, STATUS_LABEL[s], list.counts[s]))}
      </nav>
      <div className="overflow-x-auto rounded-[6px] border border-grey-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Received (Cairo)</th>
              <th className="px-4 py-3 text-start font-medium">From</th>
              <th className="px-4 py-3 text-start font-medium">Type</th>
              <th className="px-4 py-3 text-start font-medium">Subject</th>
              <th className="px-4 py-3 text-start font-medium">Language</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((e) => (
              <tr key={e.id} className={e.status === "NEW" ? "font-medium" : undefined}>
                <td className="px-4 py-2.5 tabular-nums">{when.format(e.createdAt)}</td>
                <td className="px-4 py-2.5">
                  <Link
                    href={`/dashboard/enquiries/${e.id}`}
                    className="text-blue-600 underline-offset-2 hover:underline"
                  >
                    {e.name}
                  </Link>
                  <span className="block text-grey-500">{e.email}</span>
                </td>
                <td className="px-4 py-2.5">{TYPE_LABEL[e.type]}</td>
                <td className="px-4 py-2.5">{e.subject ?? "—"}</td>
                <td className="px-4 py-2.5 uppercase">{e.locale}</td>
                <td className="px-4 py-2.5">{STATUS_LABEL[e.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && <p className="p-4 text-grey-500">No enquiries here yet.</p>}
      </div>
      {list.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {list.page > 1 && (
            <Link
              href={`/dashboard/enquiries?${new URLSearchParams({ ...(status ? { status } : {}), page: String(list.page - 1) })}`}
            >
              Previous
            </Link>
          )}
          <span>
            Page {list.page} of {list.pages}
          </span>
          {list.page < list.pages && (
            <Link
              href={`/dashboard/enquiries?${new URLSearchParams({ ...(status ? { status } : {}), page: String(list.page + 1) })}`}
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

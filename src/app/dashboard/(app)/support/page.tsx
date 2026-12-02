import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listTicketsForStaff, TICKET_STATUSES } from "@/server/modules/customer";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../enquiries/labels";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { ticketRowAction } from "../actions";
import { NoAccess } from "../NoAccess";
import { RowMenu } from "../RowMenu";
import { FilterTabs, PageHeader, Pager, SearchForm, tableWrap } from "../ui";
import { TICKET_KIND_LABEL, TICKET_STATUS_LABEL } from "./labels";

export const metadata: Metadata = { title: "Customer support" };

const TICKET_TONE: Record<string, StatusTone> = {
  NEW: "warning",
  OPEN: "warning",
  IN_PROGRESS: "info",
  REPLIED: "success",
  CLOSED: "neutral",
};

export default async function SupportInboxPage({ searchParams }: PageProps<"/dashboard/support">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "support:view")) return <NoAccess />;
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q : "";
  const list = await listTicketsForStaff(actor, { status, q, page: Number(sp.page) || 1 });
  const canReply = hasPermission(actor.permissions, "support:reply");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer support"
        description="Requests from signed-in customers, most recent message first. Cancellation and deletion requests are handled here by hand; nothing is cancelled or deleted automatically."
      />
      <div className="flex flex-col gap-3">
        <FilterTabs
          label="Filter by status"
          base="/dashboard/support"
          param="status"
          current={status}
          keep={{ q: q || undefined }}
          options={[
            { value: undefined, label: "All" },
            ...TICKET_STATUSES.map((s) => ({
              value: s,
              label: TICKET_STATUS_LABEL[s]!,
              count: list.counts[s],
            })),
          ]}
        />
        <SearchForm
          action="/dashboard/support"
          value={q}
          label="Search reference, subject or email"
          hidden={{ status }}
        />
      </div>
      <div className={tableWrap}>
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Last message (Cairo)</th>
              <th className="px-4 py-3 text-start font-medium">Request</th>
              <th className="px-4 py-3 text-start font-medium">Customer</th>
              <th className="px-4 py-3 text-start font-medium">Topic</th>
              <th className="px-4 py-3 text-start font-medium">Booking</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
              <th className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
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
                <td className="px-4 py-2.5">
                  <StatusPill tone={TICKET_TONE[r.status] ?? "neutral"}>
                    {TICKET_STATUS_LABEL[r.status] ?? r.status}
                  </StatusPill>
                </td>
                <td className="px-4 py-2.5 text-end">
                  <RowMenu
                    label={`Actions for ${r.reference}`}
                    action={ticketRowAction.bind(null, r.id)}
                    items={[
                      { id: "view", label: "Open and reply", href: `/dashboard/support/${r.id}` },
                      ...(canReply
                        ? (["IN_PROGRESS", "CLOSED"] as const)
                            .filter((s) => s !== r.status)
                            .map((s) => ({ id: s, label: `Mark ${TICKET_STATUS_LABEL[s]!.toLowerCase()}` }))
                        : []),
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && <p className="p-4 text-grey-500">No requests here.</p>}
      </div>
      <Pager
        base="/dashboard/support"
        page={list.page}
        pages={list.pages}
        params={{ status, q: q || undefined }}
      />
    </div>
  );
}

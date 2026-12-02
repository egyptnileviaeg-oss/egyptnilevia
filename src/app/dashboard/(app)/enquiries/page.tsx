import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { ENQUIRY_STATUSES, ENQUIRY_TYPES, listEnquiries } from "@/server/modules/enquiries";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { enquiryRowAction } from "../actions";
import { NoAccess } from "../NoAccess";
import { RowMenu } from "../RowMenu";
import { FilterTabs, inlineLink, PageHeader, Pager, SearchForm, str, tableWrap, td, th } from "../ui";
import { STATUS_LABEL, TYPE_LABEL, when } from "./labels";

export const metadata: Metadata = { title: "Customer enquiries" };

const ENQUIRY_TONE: Record<string, StatusTone> = {
  NEW: "warning",
  OPEN: "info",
  IN_PROGRESS: "info",
  REPLIED: "success",
  CONVERTED: "success",
  CLOSED: "neutral",
};

export default async function EnquiriesPage({ searchParams }: PageProps<"/dashboard/enquiries">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "enquiry:view")) return <NoAccess />;
  const sp = await searchParams;
  const filter = { status: str(sp.status), type: str(sp.type), assigned: str(sp.assigned), q: str(sp.q) };
  const list = await listEnquiries(actor, { ...filter, page: Number(sp.page) || 1 });
  const canEdit = hasPermission(actor.permissions, "enquiry:edit");
  const base = "/dashboard/enquiries";
  const filtered = Object.values(filter).some(Boolean);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer enquiries"
        description="Messages and tailor-made requests sent from the website, newest first."
      />
      <div className="flex flex-col gap-3">
        <FilterTabs
          label="Filter by status"
          base={base}
          param="status"
          current={filter.status}
          keep={{ ...filter, status: undefined }}
          options={[
            { value: undefined, label: "All" },
            ...ENQUIRY_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s]!, count: list.counts[s] })),
          ]}
        />
        <FilterTabs
          label="Filter by type"
          base={base}
          param="type"
          current={filter.type}
          keep={{ ...filter, type: undefined }}
          options={[
            { value: undefined, label: "All types" },
            ...ENQUIRY_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t]! })),
          ]}
        />
        <FilterTabs
          label="Filter by handler"
          base={base}
          param="assigned"
          current={filter.assigned}
          keep={{ ...filter, assigned: undefined }}
          options={[
            { value: undefined, label: "Anyone" },
            { value: "me", label: "Mine" },
            { value: "none", label: "Not assigned" },
          ]}
        />
        <div className="flex flex-wrap items-end gap-3">
          <SearchForm
            action={base}
            value={filter.q}
            label="Search name, email or subject"
            hidden={{ ...filter, q: undefined }}
          />
          {filtered && (
            <Link href={base} className={`${inlineLink} pb-2 text-sm`}>
              Clear filters
            </Link>
          )}
        </div>
      </div>
      <div className={tableWrap}>
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr>
              <th className={th}>Received (Cairo)</th>
              <th className={th}>From</th>
              <th className={th}>Type</th>
              <th className={th}>Subject</th>
              <th className={th}>Language</th>
              <th className={th}>Status</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.rows.map((e) => (
              <tr key={e.id} className={e.status === "NEW" ? "font-medium" : undefined}>
                <td className={`${td} tabular-nums`}>{when.format(e.createdAt)}</td>
                <td className={td}>
                  <Link href={`/dashboard/enquiries/${e.id}`} className={inlineLink}>
                    {e.name}
                  </Link>
                  <span className="block text-grey-500">{e.email}</span>
                </td>
                <td className={td}>{TYPE_LABEL[e.type]}</td>
                <td className={td}>{e.subject ?? "—"}</td>
                <td className={`${td} uppercase`}>{e.locale}</td>
                <td className={td}>
                  <StatusPill tone={ENQUIRY_TONE[e.status] ?? "neutral"}>{STATUS_LABEL[e.status]}</StatusPill>
                </td>
                <td className={`${td} text-end`}>
                  <RowMenu
                    label={`Actions for ${e.name}`}
                    action={enquiryRowAction.bind(null, e.id)}
                    items={[
                      { id: "view", label: "Open", href: `/dashboard/enquiries/${e.id}` },
                      ...(canEdit
                        ? (["IN_PROGRESS", "REPLIED", "CLOSED"] as const)
                            .filter((s) => s !== e.status && e.status !== "CONVERTED")
                            .map((s) => ({ id: s, label: `Mark ${STATUS_LABEL[s]!.toLowerCase()}` }))
                        : []),
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && (
          <p className="p-4 text-grey-500">
            {filtered ? "No enquiries match these filters." : "No enquiries here yet."}
          </p>
        )}
      </div>
      <Pager base={base} page={list.page} pages={list.pages} params={filter} />
    </div>
  );
}

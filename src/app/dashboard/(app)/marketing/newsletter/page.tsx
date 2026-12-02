import type { Metadata } from "next";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { listSubscribers, SUBSCRIBER_STATUSES } from "@/server/modules/admin/marketing";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../../enquiries/labels";
import { NoAccess } from "../../NoAccess";
import { FilterTabs, PageHeader, Pager, SearchForm, secondaryLink, str, tableWrap, td, th } from "../../ui";

export const metadata: Metadata = { title: "Newsletter" };

const LABEL: Record<string, [string, StatusTone]> = {
  pending: ["Waiting for confirmation", "warning"],
  subscribed: ["Subscribed", "success"],
  unsubscribed: ["Unsubscribed", "neutral"],
};

export default async function NewsletterPage({ searchParams }: PageProps<"/dashboard/marketing/newsletter">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "marketing:view")) return <NoAccess />;
  const sp = await searchParams;
  const filter = { status: str(sp.status), q: str(sp.q) };
  const list = await listSubscribers(actor, { ...filter, page: Number(sp.page) || 1 });
  const base = "/dashboard/marketing/newsletter";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Newsletter"
        description="People who signed up on the website. Only those who confirmed by email count as subscribed. Sending happens in your email service: export the subscribed list there."
        actions={
          hasPermission(actor.permissions, "customer:export") ? (
            <a href="/api/dashboard/newsletter" className={secondaryLink} download>
              Export subscribed (CSV)
            </a>
          ) : null
        }
      />
      <div className="flex flex-col gap-3">
        <FilterTabs
          label="Filter by status"
          base={base}
          param="status"
          current={filter.status}
          keep={{ q: filter.q }}
          options={[
            { value: undefined, label: "All" },
            ...SUBSCRIBER_STATUSES.map((s) => ({ value: s, label: LABEL[s]![0], count: list.counts[s] })),
          ]}
        />
        <SearchForm
          action={base}
          value={filter.q}
          label="Search by email"
          hidden={{ status: filter.status }}
        />
      </div>
      <div className={tableWrap}>
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr>
              <th className={th}>Email</th>
              <th className={th}>Language</th>
              <th className={th}>Signed up (Cairo)</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.rows.map((r) => {
              const [label, tone] = LABEL[r.status] ?? [r.status, "neutral" as StatusTone];
              return (
                <tr key={r.id}>
                  <td className={td}>{r.email}</td>
                  <td className={`${td} uppercase`}>{r.locale}</td>
                  <td className={`${td} tabular-nums`}>{when.format(r.consentAt)}</td>
                  <td className={td}>
                    <StatusPill tone={tone}>{label}</StatusPill>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.rows.length === 0 && <p className="p-4 text-grey-500">No sign-ups here.</p>}
      </div>
      <Pager base={base} page={list.page} pages={list.pages} params={filter} />
    </div>
  );
}

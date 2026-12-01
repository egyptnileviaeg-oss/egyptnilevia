import type { Metadata } from "next";
import Link from "next/link";
import { listCustomers, listGuestBookers } from "@/server/modules/admin/customers";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../enquiries/labels";
import { NoAccess } from "../NoAccess";
import { FilterTabs, inlineLink, PageHeader, Pager, SearchForm, str, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/dashboard/customers">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "customer:view")) return <NoAccess />;
  const sp = await searchParams;
  const q = str(sp.q);
  const view = str(sp.view) === "guests" ? "guests" : undefined;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customers"
        description="Travellers with an account, and guests who booked without one."
      />
      <FilterTabs
        label="Customer type"
        base="/dashboard/customers"
        param="view"
        current={view}
        keep={{ q }}
        options={[
          { value: undefined, label: "With an account" },
          { value: "guests", label: "Guests" },
        ]}
      />
      <SearchForm action="/dashboard/customers" value={q} label="Search by name or email" hidden={{ view }} />
      {view === "guests" ? (
        <Guests q={q} actor={actor} />
      ) : (
        <Accounts q={q} page={Number(sp.page) || 1} actor={actor} />
      )}
    </div>
  );
}

async function Accounts({
  q,
  page,
  actor,
}: {
  q?: string;
  page: number;
  actor: Parameters<typeof listCustomers>[0];
}) {
  const list = await listCustomers(actor, { q, page });
  return (
    <>
      <div className={tableWrap}>
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Country</th>
              <th className={th}>Language</th>
              <th className={th}>Bookings</th>
              <th className={th}>Joined (Cairo)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <Link href={`/dashboard/customers/${c.id}`} className={inlineLink}>
                    {c.name}
                  </Link>
                  {c.status !== "ACTIVE" && (
                    <span className="ms-2 text-xs text-grey-500">{c.status.toLowerCase()}</span>
                  )}
                </td>
                <td className={td}>
                  {c.email}
                  {!c.emailVerified && <span className="block text-xs text-grey-500">Not verified</span>}
                </td>
                <td className={td}>{c.country ?? "—"}</td>
                <td className={`${td} uppercase`}>{c.preferredLocale}</td>
                <td className={`${td} tabular-nums`}>{c.bookings}</td>
                <td className={`${td} tabular-nums`}>{when.format(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && (
          <p className="p-4 text-grey-500">{q ? "No customers match." : "No customer accounts yet."}</p>
        )}
      </div>
      <Pager base="/dashboard/customers" page={list.page} pages={list.pages} params={{ q }} />
    </>
  );
}

async function Guests({ q, actor }: { q?: string; actor: Parameters<typeof listGuestBookers>[0] }) {
  const rows = await listGuestBookers(actor, { q });
  return (
    <div className={tableWrap}>
      <table className="w-full min-w-[560px] text-sm">
        <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
          <tr>
            <th className={th}>Email</th>
            <th className={th}>Bookings</th>
            <th className={th}>Last booking (Cairo)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-grey-200">
          {rows.map((g) => (
            <tr key={g.email}>
              <td className={td}>
                <Link href={`/dashboard/bookings?q=${encodeURIComponent(g.email)}`} className={inlineLink}>
                  {g.email}
                </Link>
              </td>
              <td className={`${td} tabular-nums`}>{g.bookings}</td>
              <td className={`${td} tabular-nums`}>{g.lastBookedAt ? when.format(g.lastBookedAt) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="p-4 text-grey-500">No guest bookings{q ? " match" : " yet"}.</p>}
      <p className="border-t border-grey-200 p-3 text-xs text-grey-500">
        The 50 most recent. When a guest creates an account with the same verified email, their bookings move
        to it.
      </p>
    </div>
  );
}

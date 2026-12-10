import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { listCruises } from "@/server/modules/catalog-admin/cruises";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "Nile cruises" };

const TONE = { DRAFT: "neutral", PUBLISHED: "success", UNPUBLISHED: "warning", ARCHIVED: "danger" } as const;

/** All Nile cruises (products in the Nile cruises category) with their cabin prices and ships. */
export default async function CruisesPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:view")) return <NoAccess />;
  const rows = await listCruises(actor);
  const canEdit = hasPermission(actor.permissions, "product:edit");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nile cruises"
        description="Every product in the Nile cruises category. Edit cabin prices, ships and cruise facts here; texts, photos and the itinerary are edited on the product."
      />
      <div className={tableWrap}>
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr>
              <th className={th}>Cruise</th>
              <th className={th}>Days</th>
              <th className={th}>Ships</th>
              <th className={th}>From (per person)</th>
              <th className={th}>Status</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <span className="font-semibold text-admin-900">{c.title}</span>
                  <span className="block text-xs text-grey-500">
                    <span className="font-mono">{c.code}</span> · {c.city}
                  </span>
                </td>
                <td className={`${td} tabular-nums`}>{c.days ?? "—"}</td>
                <td className={td}>{c.ships.length ? c.ships.join(", ") : "—"}</td>
                <td className={`${td} font-semibold tabular-nums`}>
                  {c.fromPrice ? (
                    `US$${c.fromPrice}`
                  ) : (
                    <span className="font-normal text-grey-500">On request</span>
                  )}
                </td>
                <td className={td}>
                  <StatusPill tone={TONE[c.status as keyof typeof TONE] ?? "neutral"}>
                    {c.status.toLowerCase()}
                  </StatusPill>
                </td>
                <td className={`${td} text-end whitespace-nowrap`}>
                  {canEdit && (
                    <Link href={`/dashboard/cruises/${encodeURIComponent(c.code)}`} className={inlineLink}>
                      Prices and ships
                    </Link>
                  )}
                  <Link href={`/dashboard/products/${c.id}`} className={`${inlineLink} ms-4`}>
                    Texts and photos
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-4 text-grey-500">No product is in the Nile cruises category yet.</p>
        )}
      </div>
    </div>
  );
}

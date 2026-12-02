import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { listDestinationsForStaff } from "@/server/modules/catalog-admin/destinations";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PRODUCT_STATUS_LABEL } from "../products/labels";
import { inlineLink, PageHeader, tableWrap, td, th } from "../ui";
import { RowMenu } from "../RowMenu";
import { destinationRowAction } from "./actions";
import { NewDestinationForm } from "./NewDestinationForm";

export const metadata: Metadata = { title: "Destinations" };

export default async function DestinationsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "destination:view")) return <NoAccess />;
  const rows = await listDestinationsForStaff(actor);
  const can = (p: Permission) => hasPermission(actor.permissions, p);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Destinations"
        description="Places travellers can explore. Each tour or excursion has one main destination."
      />
      {hasPermission(actor.permissions, "destination:create") && <NewDestinationForm />}
      <div className={tableWrap}>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Destination</th>
              <th className={th}>Products</th>
              <th className={th}>Live languages</th>
              <th className={th}>Order</th>
              <th className={th}>Status</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {rows.map((d) => (
              <tr key={d.id}>
                <td className={td}>
                  <Link href={`/dashboard/destinations/${d.id}`} className={inlineLink}>
                    {d.name}
                  </Link>
                  <span className="block text-grey-500">{d.key}</span>
                </td>
                <td className={`${td} tabular-nums`}>{d.products}</td>
                <td className={`${td} uppercase`}>{d.languages.join(", ") || "—"}</td>
                <td className={`${td} tabular-nums`}>{d.sortOrder}</td>
                <td className={td}>
                  <StatusPill tone={d.status === "PUBLISHED" ? "success" : "neutral"}>
                    {PRODUCT_STATUS_LABEL[d.status] ?? d.status}
                  </StatusPill>
                </td>
                <td className={`${td} text-end`}>
                  <RowMenu
                    label={`Actions for ${d.name}`}
                    action={destinationRowAction.bind(null, d.id)}
                    items={[
                      { id: "edit", label: "Edit", href: `/dashboard/destinations/${d.id}` },
                      ...(d.liveSlug
                        ? [{ id: "view", label: "View on website", href: `/en/destinations/${d.liveSlug}` }]
                        : []),
                      ...(can("destination:publish")
                        ? [
                            d.status === "PUBLISHED"
                              ? { id: "unpublish", label: "Unpublish" }
                              : { id: "publish", label: "Publish" },
                          ]
                        : []),
                      ...(can("destination:edit")
                        ? [
                            { id: "up", label: "Move earlier" },
                            { id: "down", label: "Move later" },
                          ]
                        : []),
                      ...(can("destination:delete")
                        ? [
                            {
                              id: "archive",
                              label: "Archive",
                              danger: true,
                              confirm: {
                                title: `Archive ${d.name}?`,
                                message:
                                  "It disappears from the website. Destinations that still have products cannot be archived.",
                                label: "Archive",
                              },
                            },
                          ]
                        : []),
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-grey-500">No destinations yet.</p>}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { listRedirects } from "@/server/modules/seo/overview";
import { smallButton } from "../../form-bits";
import { NoAccess } from "../../NoAccess";
import { PageHeader, tableWrap, td, th } from "../../ui";
import { redirectOpAction } from "../actions";
import { RedirectForm } from "./RedirectForm";

export const metadata: Metadata = { title: "Redirect Manager" };

export default async function RedirectsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "seo:view")) return <NoAccess />;
  const rows = await listRedirects(actor);
  const canEdit = hasPermission(actor.permissions, "seo:edit");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Redirect Manager"
        description="Send visitors and search engines from an old address to a new one (permanent 301). City guide address changes are added here automatically."
      />
      {canEdit && (
        <section className="rounded-2xl border border-admin-line bg-white p-5 shadow-card">
          <RedirectForm />
        </section>
      )}
      {rows.length === 0 ? (
        <p className="text-grey-500">No redirects yet.</p>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className="bg-grey-50 text-grey-600">
              <tr>
                <th className={th}>Old address</th>
                <th className={th}>New address</th>
                <th className={th}>Visits</th>
                <th className={th}>Status</th>
                {canEdit && (
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-grey-200">
                  <td className={`${td} break-all`}>{r.fromPath}</td>
                  <td className={`${td} break-all`}>{r.toPath}</td>
                  <td className={td}>{r.hits}</td>
                  <td className={td}>{r.active ? "Active" : "Off"}</td>
                  {canEdit && (
                    <td className={`${td} text-end`}>
                      <div className="flex justify-end gap-1">
                        <form action={redirectOpAction.bind(null, r.id, r.active ? "disable" : "enable")}>
                          <button type="submit" className={smallButton}>
                            {r.active ? "Turn off" : "Turn on"}
                          </button>
                        </form>
                        <form action={redirectOpAction.bind(null, r.id, "delete")}>
                          <button type="submit" className={smallButton} aria-label={`Delete redirect from ${r.fromPath}`}>
                            Delete
                          </button>
                        </form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

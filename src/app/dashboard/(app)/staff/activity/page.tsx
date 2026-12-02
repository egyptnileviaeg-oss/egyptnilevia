import type { Metadata } from "next";
import { listAuditEntries } from "@/server/modules/audit/queries";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";

export const metadata: Metadata = { title: "Activity log" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Africa/Cairo",
});

const LABELS: Record<string, string> = {
  "staff.invite": "Invited a team member",
  "staff.accept_invitation": "Accepted an invitation",
  "staff.revoke_invitation": "Revoked an invitation",
  "staff.suspend": "Suspended an account",
  "staff.reactivate": "Reactivated an account",
  "staff.set_roles": "Changed roles",
  "role.update_permissions": "Changed a role's permissions",
};

function summary(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  return Object.entries(value as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
    .join("; ");
}

export default async function ActivityPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "audit:view")) return <NoAccess />;
  const entries = await listAuditEntries(actor);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-admin-900">Activity log</h1>
        <p className="mt-1 text-grey-500">
          The latest 100 recorded staff actions. Entries cannot be edited or deleted.
        </p>
      </div>
      <div className="relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Time (Cairo)</th>
              <th className="px-4 py-3 text-start font-medium">Who</th>
              <th className="px-4 py-3 text-start font-medium">Action</th>
              <th className="px-4 py-3 text-start font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {entries.map((e) => (
              <tr key={e.id} className="align-top">
                <td className="px-4 py-2.5 tabular-nums">{when.format(e.at)}</td>
                <td className="px-4 py-2.5">{e.actor ? e.actor.name : "System (setup script)"}</td>
                <td className="px-4 py-2.5">{LABELS[e.action] ?? e.action}</td>
                <td className="px-4 py-2.5 text-grey-700">
                  {e.before ? <span className="block">Before: {summary(e.before)}</span> : null}
                  {e.after ? <span className="block">After: {summary(e.after)}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <p className="p-4 text-grey-500">No actions recorded yet.</p>}
      </div>
    </div>
  );
}

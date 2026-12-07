import type { Metadata } from "next";
import { StatusPill } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { listAssignableRoles, listStaff } from "@/server/modules/staff/staff-service";
import { NoAccess } from "../NoAccess";
import { AddStaffButton, StaffRowActions } from "./StaffClient";

export const metadata: Metadata = { title: "Staff members" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function StaffPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "staff:view")) return <NoAccess />;
  const canEditRoles =
    hasPermission(actor.permissions, "staff:edit") && hasPermission(actor.permissions, "staff:create");
  const canSuspend = hasPermission(actor.permissions, "staff:suspend");
  const [staff, roles] = await Promise.all([
    listStaff(actor),
    canEditRoles ? listAssignableRoles(actor) : Promise.resolve([]),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-admin-900">Staff members</h1>
          <p className="mt-1 text-grey-500">
            {staff.length} accounts. Role changes apply on the member&apos;s next page load.
          </p>
        </div>
        {canEditRoles && <AddStaffButton roles={roles} />}
      </div>
      <div className="relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Name</th>
              <th className="px-4 py-3 text-start font-medium">Roles</th>
              <th className="px-4 py-3 text-start font-medium">Status</th>
              <th className="px-4 py-3 text-start font-medium">Last sign-in (Cairo)</th>
              <th className="px-4 py-3 text-end font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {staff.map((m) => (
              <tr key={m.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-medium text-charcoal-900">{m.name}</p>
                  <p className="text-grey-500">{m.email}</p>
                </td>
                <td className="px-4 py-3">{m.roles.map((r) => r.name).join(", ") || "None"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    <StatusPill tone={m.status === "ACTIVE" ? "success" : "danger"}>
                      {m.status === "ACTIVE" ? "Active" : "Suspended"}
                    </StatusPill>
                    {!m.twoFactorEnabled && <StatusPill tone="warning">2FA not set up</StatusPill>}
                  </div>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {m.lastSignInAt ? when.format(m.lastSignInAt) : "Never"}
                </td>
                <td className="px-4 py-3">
                  {m.id !== actor.userId && (
                    <StaffRowActions
                      member={{ id: m.id, name: m.name, status: m.status, roleIds: m.roles.map((r) => r.id) }}
                      roles={roles}
                      canEditRoles={canEditRoles}
                      canSuspend={canSuspend}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

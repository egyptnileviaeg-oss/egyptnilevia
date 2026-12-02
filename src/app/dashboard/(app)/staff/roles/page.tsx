import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { ALL_PERMISSIONS, hasPermission, PERMISSION_CATALOGUE } from "@/server/modules/rbac/permissions";
import { listRolesForStaff } from "@/server/modules/staff/staff-service";
import { NoAccess } from "../../NoAccess";
import { PageHeader } from "../../ui";
import { RoleForm } from "./RoleForm";

export const metadata: Metadata = { title: "Roles and permissions" };

export default async function RolesPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "role:manage")) return <NoAccess />;
  const roles = await listRolesForStaff(actor);
  const grantable = ALL_PERMISSIONS.filter((p) => hasPermission(actor.permissions, p));
  const catalogue = Object.entries(PERMISSION_CATALOGUE) as [string, readonly string[]][];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Roles and permissions"
        description="What each role may do. Every page and action checks these on the server. Changes apply to everyone with the role."
      />
      {roles.map((r) => (
        <RoleForm
          key={`${r.id}-${r.permissions.join()}-${r.name}`}
          role={r}
          catalogue={catalogue}
          grantable={grantable}
        />
      ))}
      <section aria-labelledby="new-role" className="flex flex-col gap-2">
        <h2 id="new-role" className="text-lg font-semibold text-admin-900">
          Add a custom role
        </h2>
        <RoleForm catalogue={catalogue} grantable={grantable} />
      </section>
    </div>
  );
}

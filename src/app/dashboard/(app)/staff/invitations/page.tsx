import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { listAssignableRoles, listOpenInvitations } from "@/server/modules/staff/staff-service";
import { revokeInvitationAction } from "../../actions";
import { NoAccess } from "../../NoAccess";
import { InviteForm } from "../StaffClient";

export const metadata: Metadata = { title: "Invitations" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function InvitationsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "staff:create")) return <NoAccess />;
  const [roles, open] = await Promise.all([listAssignableRoles(actor), listOpenInvitations(actor)]);
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-admin-900">Invitations</h1>
        <p className="mt-1 text-grey-500">You can only give roles whose permissions you hold yourself.</p>
      </div>
      <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
        <h2 className="mb-4 font-semibold text-admin-900">Invite a team member</h2>
        <InviteForm roles={roles} />
      </section>
      <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
        <h2 className="font-semibold text-admin-900">Open invitations</h2>
        {open.length === 0 ? (
          <p className="mt-3 text-grey-500">No invitations are waiting to be accepted.</p>
        ) : (
          <ul className="mt-3 divide-y divide-grey-200">
            {open.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-charcoal-900">{inv.email}</p>
                  <p className="text-grey-500">Expires {when.format(inv.expiresAt)}</p>
                </div>
                <form action={revokeInvitationAction}>
                  <input type="hidden" name="invitationId" value={inv.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Revoke
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

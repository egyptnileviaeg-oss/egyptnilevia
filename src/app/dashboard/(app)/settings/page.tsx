import type { Metadata } from "next";
import { readGeneralSettings } from "@/server/modules/admin/settings";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PageHeader } from "../ui";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "General settings" };

export default async function SettingsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "settings:manage")) return <NoAccess />;
  const s = await readGeneralSettings(actor);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="General settings"
        description="Company details, social networks, where staff notices go, and booking times."
      />
      <SettingsForm key={JSON.stringify(s)} s={s} />
    </div>
  );
}

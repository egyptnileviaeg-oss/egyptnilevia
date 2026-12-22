import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { StatusPill } from "@/components/ui/States";
import { systemHealth } from "@/server/modules/admin/health";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader, secondaryLink } from "../../ui";

export const metadata: Metadata = { title: "System health" };

const TONE = { ok: "success", warning: "warning", problem: "danger" } as const;
const LABEL = { ok: "Working", warning: "Check", problem: "Problem" } as const;

export default async function HealthPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "settings:manage")) return <NoAccess />;
  const checks = await systemHealth(actor, await headers());
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="System health"
        description="Live checks run each time this page opens. Secret values are never shown, only whether they are set."
        actions={
          <Link href="/dashboard/settings/health" prefetch={false} className={secondaryLink}>
            Check again
          </Link>
        }
      />
      <ul className="divide-y divide-grey-200 rounded-xl border border-grey-200 bg-white shadow-card">
        {checks.map((c) => (
          <li key={c.name} className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-medium text-admin-900">{c.name}</p>
              <p className="mt-0.5 text-sm text-grey-500">{c.detail}</p>
            </div>
            <StatusPill tone={TONE[c.state]}>{LABEL[c.state]}</StatusPill>
          </li>
        ))}
      </ul>
    </div>
  );
}

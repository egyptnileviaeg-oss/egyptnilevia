import { Suspense } from "react";
import { DashboardShell } from "@/components/shells/DashboardShell";
import Link from "next/link";
import { VideoCovers } from "@/components/dashboard/VideoCovers";
import { ExternalLink, LogOut, UserRound } from "lucide-react";
import { InstallAppButton, PwaClient } from "@/components/dashboard/pwa";
import { Skeleton } from "@/components/ui/States";
import { liveDashboardNav } from "@/lib/dashboard/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { dashboardSearchAction, signOutAction } from "./actions";
import { DashboardSearch } from "@/components/dashboard/DashboardSearch";
import { QUICK_ACTIONS } from "./quick-actions";

/** Signed-in staff area. Every page also authorizes its own permission; the sidebar only hides what is not allowed. */
export default function StaffAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <StaffFrame>{children}</StaffFrame>
    </Suspense>
  );
}

async function StaffFrame({ children }: { children: React.ReactNode }) {
  const { actor } = await requireStaff();
  return (
    <DashboardShell
      nav={liveDashboardNav(actor.permissions)}
      userName={actor.name}
      userRole={
        actor.isSuperAdmin
          ? "Super admin"
          : (actor.roleKeys[0] ?? "Staff").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase())
      }
      quickActions={QUICK_ACTIONS.filter((a) => hasPermission(actor.permissions, a.permission)).map(
        ({ label, href }) => ({ label, href }),
      )}
      search={<DashboardSearch search={dashboardSearchAction} />}
      websiteHref="/en"
      userMenu={
        <>
          <Link href="/dashboard/account" className={menuItem}>
            <UserRound aria-hidden className="size-4" /> My account
          </Link>
          <a href="/en" target="_blank" rel="noreferrer" className={menuItem}>
            <ExternalLink aria-hidden className="size-4" /> View website
          </a>
          <InstallAppButton />
          <div className="my-1 border-t border-admin-line" />
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[0.84rem] font-medium text-danger-600 transition-colors hover:bg-danger-50"
            >
              <LogOut aria-hidden className="size-4" />
              Sign out
            </button>
          </form>
        </>
      }
    >
      <main id="main-content">{children}</main>
      <PwaClient />
      {hasPermission(actor.permissions, "media:create") && <VideoCovers />}
    </DashboardShell>
  );
}

const menuItem =
  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[0.84rem] font-medium text-admin-ink transition-colors hover:bg-admin-soft";

/** Header "Create" menu: only real creation pages, filtered by permission. */

function ShellFallback() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 bg-admin-900 lg:block" />
      <div className="flex-1 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    </div>
  );
}

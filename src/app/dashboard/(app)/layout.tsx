import { Suspense } from "react";
import { DashboardShell } from "@/components/shells/DashboardShell";
import { LogOut } from "lucide-react";
import { Skeleton } from "@/components/ui/States";
import { liveDashboardNav } from "@/lib/dashboard/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { signOutAction } from "./actions";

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
      quickActions={QUICK_ACTIONS.filter((a) => hasPermission(actor.permissions, a.permission))}
      userMenu={
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[0.84rem] font-medium text-danger-600 transition-colors hover:bg-danger-50"
          >
            <LogOut aria-hidden className="size-4" />
            Sign out
          </button>
        </form>
      }
    >
      <main id="main-content">{children}</main>
    </DashboardShell>
  );
}

/** Header "Create" menu: only real creation pages, filtered by permission. */
const QUICK_ACTIONS: { label: string; href: string; permission: Permission }[] = [
  { label: "New booking", href: "/dashboard/bookings/new", permission: "booking:create" },
  { label: "New tour or excursion", href: "/dashboard/products/new", permission: "product:create" },
  { label: "Upload media", href: "/dashboard/media", permission: "media:create" },
  { label: "Invite staff member", href: "/dashboard/staff/invitations", permission: "staff:create" },
];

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

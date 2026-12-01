import { Suspense } from "react";
import { DashboardShell } from "@/components/shells/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import { liveDashboardNav } from "@/lib/dashboard/navigation";
import { requireStaff } from "@/server/modules/auth/session";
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
      userMenu={
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      }
    >
      <main id="main-content">{children}</main>
    </DashboardShell>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 bg-navy-950 lg:block" />
      <div className="flex-1 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    </div>
  );
}

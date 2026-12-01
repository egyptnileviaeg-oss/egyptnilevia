import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import type { DashboardNavGroup } from "@/lib/dashboard/navigation";
import { DashboardNavList } from "./DashboardNavList";

/**
 * Staff platform frame: compact navy sidebar (permission-filtered groups), grey canvas, white panels.
 * Pages render their own `<h1>`; `title` is only used by the design-system preview.
 */
export function DashboardShell({
  nav,
  activeHref,
  title,
  userName,
  userMenu,
  children,
}: {
  nav: DashboardNavGroup[];
  activeHref?: string;
  title?: string;
  userName: string;
  userMenu?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[640px] bg-grey-100 text-sm print:bg-white">
      <aside className="hidden w-64 shrink-0 flex-col bg-navy-950 text-ivory-50 lg:flex print:hidden">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo variant="wordmark-reversed" height={26} alt="Egypt Nilevia" />
        </div>
        <DashboardNavList nav={nav} activeHref={activeHref} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-grey-200 bg-white px-6 print:hidden">
          {title ? (
            <h1 className="text-base font-semibold text-navy-900">{title}</h1>
          ) : (
            <span className="lg:hidden">
              <Logo variant="wordmark-color" height={22} alt="Egypt Nilevia" />
            </span>
          )}
          <div className="ms-auto flex items-center gap-4">
            <span className="text-grey-500">{userName}</span>
            {userMenu}
          </div>
        </header>
        {/* Small screens: the same sidebar links in a collapsible panel. */}
        <details className="border-b border-white/10 bg-navy-950 text-ivory-50 lg:hidden print:hidden">
          <summary className="cursor-pointer px-6 py-3 text-sm font-medium">Menu</summary>
          <DashboardNavList nav={nav} activeHref={activeHref} />
        </details>
        <div className="flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

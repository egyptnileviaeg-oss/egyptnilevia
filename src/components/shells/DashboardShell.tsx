import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import type { DashboardNavGroup } from "@/lib/dashboard/navigation";
import { cn } from "@/lib/cn";

/**
 * Staff platform frame: compact navy sidebar (permission-filtered groups), grey canvas, white panels.
 * Real routes are added with authentication in Phase 2; this shell is previewed in the design system.
 */
export function DashboardShell({
  nav,
  activeHref,
  title,
  userName,
  children,
}: {
  nav: DashboardNavGroup[];
  activeHref: string;
  title: string;
  userName: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[640px] bg-grey-100 text-sm">
      <aside className="hidden w-64 shrink-0 flex-col bg-navy-950 text-ivory-50 lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo variant="wordmark-reversed" height={26} alt="Egypt Nilevia" />
        </div>
        <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-4">
          {nav.map((g) => (
            <div key={g.label} className="mb-5">
              <p className="px-2 pb-1.5 text-[0.68rem] font-semibold tracking-[0.14em] text-ivory-50/65 uppercase">
                {g.label}
              </p>
              <ul>
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      aria-current={i.href === activeHref ? "page" : undefined}
                      className={cn(
                        "block rounded-[4px] px-2 py-1.5 text-[0.84rem] text-ivory-50/80 hover:bg-white/5 hover:text-white",
                        "aria-[current=page]:bg-navy-700 aria-[current=page]:text-white",
                      )}
                    >
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-grey-200 bg-white px-6">
          <h1 className="text-base font-semibold text-navy-900">{title}</h1>
          <span className="text-grey-500">{userName}</span>
        </header>
        <div className="flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}

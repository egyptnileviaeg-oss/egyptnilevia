"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DashboardNavGroup } from "@/lib/dashboard/navigation";
import { cn } from "@/lib/cn";

/** Sidebar links; the current page is taken from the URL unless `activeHref` is given (design-system preview). */
export function DashboardNavList({ nav, activeHref }: { nav: DashboardNavGroup[]; activeHref?: string }) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;
  return (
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
                  aria-current={i.href === current ? "page" : undefined}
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
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/** Account section navigation. The current page is marked for assistive technology too. */
export function PortalNav({
  label,
  items,
  unreadTemplate,
}: {
  label: string;
  items: { href: string; label: string; exact?: boolean; count?: number }[];
  unreadTemplate: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="lg:sticky lg:top-28 lg:self-start">
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
        {items.map((n) => {
          const current = n.exact
            ? pathname === n.href
            : pathname === n.href || pathname.startsWith(`${n.href}/`);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-[4px] px-3 py-2 text-sm whitespace-nowrap text-grey-700 outline-none hover:bg-white hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-blue-500",
                  "aria-[current=page]:bg-white aria-[current=page]:font-medium aria-[current=page]:text-navy-900 aria-[current=page]:shadow-sm",
                )}
              >
                {n.label}
                {!!n.count && (
                  <span className="rounded-full bg-navy-900 px-2 py-0.5 text-xs font-medium text-ivory-50">
                    <span aria-hidden>{n.count}</span>
                    <span className="sr-only">{unreadTemplate.replace("{count}", String(n.count))}</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

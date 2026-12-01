import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Customer portal frame: calm, spacious, one serif page title, clear section navigation. */
export function CustomerShell({
  nav,
  activeHref,
  title,
  children,
}: {
  nav: { href: string; label: string }[];
  activeHref: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-ivory-50">
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Account">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {nav.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={n.href === activeHref ? "page" : undefined}
                  className={cn(
                    "block rounded-[4px] px-3 py-2 text-sm whitespace-nowrap text-grey-700 hover:bg-white hover:text-navy-900",
                    "aria-[current=page]:bg-white aria-[current=page]:font-medium aria-[current=page]:text-navy-900 aria-[current=page]:shadow-sm",
                  )}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <section>
          <h1 className="mb-8 text-display-md text-navy-900">{title}</h1>
          {children}
        </section>
      </div>
    </div>
  );
}

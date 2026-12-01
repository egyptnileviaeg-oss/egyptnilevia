import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export type Crumb = { href?: string; label: string };

/** Breadcrumb trail (server-rendered links) with matching BreadcrumbList structured data. */
export function Breadcrumbs({ label, items }: { label: string; items: Crumb[] }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-grey-500">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
              {item.href && !last ? (
                <Link href={item.href} className="hover:text-navy-900 hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={last ? "text-charcoal-900" : undefined}>
                  {item.label}
                </span>
              )}
              {!last && <ChevronRight aria-hidden className="size-3.5 rtl:rotate-180" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageHeader({
  crumbs,
  crumbLabel,
  eyebrow,
  title,
  intro,
  children,
}: {
  crumbs: Crumb[];
  crumbLabel: string;
  eyebrow?: string;
  title: string;
  intro?: string | null;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-grey-200 bg-ivory-50">
      <div className="container-page py-10 lg:py-14">
        <Breadcrumbs label={crumbLabel} items={crumbs} />
        {eyebrow && <p className="eyebrow mt-8 text-gold-700">{eyebrow}</p>}
        <h1 className="mt-4 text-display-lg text-balance text-navy-900">{title}</h1>
        {intro && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-grey-700">{intro}</p>}
        {children}
      </div>
    </header>
  );
}

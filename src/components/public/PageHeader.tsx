import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export type Crumb = { href?: string; label: string };

/** Breadcrumb trail (server-rendered links) with matching BreadcrumbList structured data. */
export function Breadcrumbs({ label, items, light = false }: { label: string; items: Crumb[]; light?: boolean }) {
  return (
    <nav aria-label={label}>
      <ol className={`flex flex-wrap items-center gap-1.5 text-sm ${light ? "text-white/80" : "text-grey-500"}`}>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
              {item.href && !last ? (
                <Link href={item.href} className={`${light ? "hover:text-white" : "hover:text-navy-900"} hover:underline`}>
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={last ? (light ? "text-white" : "text-charcoal-900") : undefined}>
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
    <header className="border-b border-grey-200 bg-gradient-to-b from-grey-50 to-white">
      <div className="container-page py-10 lg:py-14">
        <Breadcrumbs label={crumbLabel} items={crumbs} />
        {eyebrow && <p className="mt-8 flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] text-gold-700 uppercase rtl:tracking-normal"><span aria-hidden className="h-px w-8 bg-gold-500" />{eyebrow}</p>}
        <h1 className="mt-4 font-display text-[clamp(2.5rem,4.6vw,4rem)] leading-[1.05] font-normal text-balance text-navy-900">{title}</h1>
        {intro && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-grey-700">{intro}</p>}
        {children}
      </div>
    </header>
  );
}

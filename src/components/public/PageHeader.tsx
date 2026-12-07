import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import type { PublicImage } from "@/server/modules/public";
import { MediaFrame } from "./Media";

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
  dark = false,
  image,
}: {
  dark?: boolean;
  image?: PublicImage | null;
  crumbs: Crumb[];
  crumbLabel: string;
  eyebrow?: string;
  title: string;
  intro?: string | null;
  children?: ReactNode;
}) {
  return (
    <header
      className={
        dark
          ? "relative overflow-hidden bg-navy-950 text-white"
          : "border-b border-grey-200 bg-gradient-to-b from-grey-50 to-white"
      }
    >
      {dark && image && <MediaFrame image={image} sizes="100vw" priority className="absolute! inset-0 opacity-45" />}
      {dark && image && <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/70 to-navy-950/35" />}
      {dark && !image && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,rgba(22,124,128,0.28),transparent_60%),radial-gradient(40rem_24rem_at_0%_120%,rgba(21,61,89,0.9),transparent_70%)]"
        />
      )}
      <div className={`container-page relative ${dark ? (image ? "pt-16 pb-16 lg:pt-24 lg:pb-24" : "py-14 lg:py-20") : "py-10 lg:py-14"}`}>
        <Breadcrumbs label={crumbLabel} items={crumbs} light={dark} />
        {eyebrow && (
          <p className={`mt-8 flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] uppercase rtl:tracking-normal ${dark ? "text-gold-400" : "text-gold-700"}`}>
            <span aria-hidden className="h-px w-8 bg-gold-500" />
            {eyebrow}
          </p>
        )}
        <h1 className={`mt-4 font-display text-[clamp(2.5rem,4.6vw,4.25rem)] leading-[1.05] font-normal text-balance ${dark ? "text-white" : "text-navy-900"}`}>{title}</h1>
        {intro && <p className={`mt-5 max-w-3xl text-lg leading-relaxed ${dark ? "text-white/80" : "text-grey-700"}`}>{intro}</p>}
        {children}
      </div>
    </header>
  );
}

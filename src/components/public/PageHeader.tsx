import type { ReactNode } from "react";
import { siteUrl } from "@/lib/seo";
import type { PublicImage } from "@/server/modules/public";
import { JsonLd } from "./JsonLd";
import { MediaFrame } from "./Media";

export type Crumb = { href?: string; label: string };

/**
 * Breadcrumb trail as BreadcrumbList structured data only. The visible trail was removed from the
 * website design; search engines still read the page's place in the site from this data.
 */
export function Breadcrumbs({ items }: { label?: string; items: Crumb[]; light?: boolean }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: c.label,
          ...(c.href ? { item: siteUrl(c.href) } : {}),
        })),
      }}
    />
  );
}

/**
 * Top of an inner page. `hero` pages open on a full-width photo with the site header floating over it
 * (the header turns white once the visitor scrolls); other pages use a calm light band.
 * `eyebrow` is accepted for older callers but no longer shown.
 */
export function PageHeader({
  crumbs,
  title,
  intro,
  children,
  dark = false,
  hero = false,
  image,
}: {
  dark?: boolean;
  hero?: boolean;
  image?: PublicImage | null;
  crumbs: Crumb[];
  crumbLabel?: string;
  eyebrow?: string;
  title: string;
  intro?: string | null;
  children?: ReactNode;
}) {
  const onDark = dark || hero;
  return (
    <header
      className={
        onDark
          ? `relative overflow-hidden bg-navy-950 text-white ${hero ? "flex min-h-[22rem] items-end lg:min-h-[32rem]" : ""}`
          : "border-b border-grey-200 bg-gradient-to-b from-grey-50 to-white"
      }
    >
      <Breadcrumbs items={crumbs} />
      {onDark && image && <MediaFrame image={image} sizes="100vw" priority className={`absolute! inset-0 ${hero ? "opacity-75" : "opacity-45"}`} />}
      {onDark && image && (
        <span
          aria-hidden
          className={`absolute inset-0 ${hero ? "bg-gradient-to-t from-navy-950/90 via-navy-950/35 to-navy-950/45" : "bg-gradient-to-t from-navy-950 via-navy-950/70 to-navy-950/35"}`}
        />
      )}
      {onDark && !image && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,rgba(22,124,128,0.28),transparent_60%),radial-gradient(40rem_24rem_at_0%_120%,rgba(21,61,89,0.9),transparent_70%)]"
        />
      )}
      <div
        className={`container-page relative w-full ${
          hero ? "pt-28 pb-10 lg:pt-40 lg:pb-20" : dark ? (image ? "pt-16 pb-16 lg:pt-24 lg:pb-24" : "py-14 lg:py-20") : "py-10 lg:py-14"
        }`}
      >
        <h1 className={`font-display text-[clamp(1.9rem,4.2vw,4rem)] leading-[1.05] font-normal text-balance ${onDark ? "text-white" : "text-navy-900"}`}>{title}</h1>
        {intro && <p className={`mt-4 line-clamp-2 max-w-3xl text-base leading-relaxed lg:mt-5 lg:text-lg ${onDark ? "text-white/85" : "text-grey-700"}`}>{intro}</p>}
        {children}
      </div>
    </header>
  );
}

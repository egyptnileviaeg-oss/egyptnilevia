import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock, MapPin } from "lucide-react";
import { CardSave } from "./CardSave";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import type { ArticleCard as ArticleCardData, DestinationCard as DestinationData, ProductCard as ProductData } from "@/server/modules/public";
import { countLabel, durationLabel, formatDate, money } from "./format";
import { MediaFrame } from "./Media";

export function productHref(locale: Locale, p: { type: "TOUR" | "EXCURSION"; slug: string }) {
  return `/${locale}/${p.type === "TOUR" ? "tours" : "excursions"}/${p.slug}`;
}

/**
 * The one tour and excursion card used everywhere on the website (D-065): 4:3 photo with a save heart,
 * destination and duration, serif title, short description and the price row.
 */
export function ProductCard({ p, locale, t, priority }: { p: ProductData; locale: Locale; t: Messages; priority?: boolean }) {
  const duration = durationLabel(t, p);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-grey-200/80 bg-white shadow-[0_1px_2px_rgba(7,27,48,0.04),0_10px_28px_-20px_rgba(7,27,48,0.35)] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-24px_rgba(7,27,48,0.45)]">
      <div className="relative">
        <MediaFrame
          image={p.image}
          priority={priority}
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="aspect-[4/3]"
          imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
          label={t.site.noImage}
        />
        {p.isFeatured && (
          <span className="absolute start-3 top-3 rounded-full bg-navy-950/80 px-2.5 py-1 text-[0.68rem] font-medium tracking-wide text-white backdrop-blur">
            {p.type === "TOUR" ? t.nav.tours : t.nav.excursions}
          </span>
        )}
        <span className="absolute end-3 top-3">
          <CardSave productId={p.id} locale={locale} label={t.product.save} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-grey-600">
          {p.destination && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-3.5 text-teal-600" />
              {p.destination.name}
            </span>
          )}
          {duration && (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5 text-teal-600" />
              {duration}
            </span>
          )}
        </p>
        <h3 className="line-clamp-2 font-display text-[1.45rem] leading-[1.15] text-navy-900">
          <Link href={productHref(locale, p)} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {p.title}
          </Link>
        </h3>
        {p.summary && <p className="line-clamp-2 text-sm leading-relaxed text-grey-600">{p.summary}</p>}
        <p className="mt-auto flex items-center justify-between gap-4 border-t border-grey-200 pt-4 text-sm">
          {p.fromPrice ? (
            <span className="text-grey-600">
              {t.site.from} <bdi className="text-lg font-semibold tabular-nums text-navy-900">{money(p.fromPrice, p.currency, locale)}</bdi>
            </span>
          ) : (
            <span className="font-medium text-navy-900">{t.site.priceOnRequest}</span>
          )}
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full border border-grey-200 text-navy-900 transition-colors group-hover:border-navy-900 group-hover:bg-navy-900 group-hover:text-white">
            <ArrowRight className="size-4 rtl:-scale-x-100" />
          </span>
        </p>
      </div>
    </article>
  );
}

/** The grid every card list uses, so spacing and columns match on all pages. */
export function ProductGrid({ items, locale, t, cols = 3 }: { items: ProductData[]; locale: Locale; t: Messages; cols?: 3 | 4 }) {
  return (
    <ul className={`grid gap-6 sm:grid-cols-2 ${cols === 4 ? "lg:grid-cols-3 xl:grid-cols-4" : "lg:grid-cols-3"}`}>
      {items.map((p) => (
        <li key={p.id}>
          <ProductCard p={p} locale={locale} t={t} />
        </li>
      ))}
    </ul>
  );
}

export function DestinationCard({ d, locale, t, index }: { d: DestinationData; locale: Locale; t: Messages; index?: number }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl bg-navy-950 text-ivory-50">
      <MediaFrame image={d.image} sizes="(min-width: 1024px) 33vw, 50vw" className="aspect-[4/5] rounded-2xl" imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.04]" />
      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-navy-950/85 via-navy-950/15 to-transparent p-6">
        {index != null && <span className="mb-2 text-[0.7rem] tracking-[0.3em] text-ivory-50/75">{String(index + 1).padStart(2, "0")}</span>}
        <h3 className="font-display text-4xl font-light">
          <Link href={`/${locale}/destinations/${d.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {d.name}
          </Link>
        </h3>
        {d.productCount > 0 && <p className="mt-1 text-sm text-ivory-50/80">{countLabel(t, d.productCount)}</p>}
        <ArrowUpRight aria-hidden className="absolute end-5 top-5 size-5 opacity-0 transition-opacity group-hover:opacity-100 rtl:-scale-x-100" />
      </div>
    </article>
  );
}

export function ArticleCard({ a, locale, t, category }: { a: ArticleCardData; locale: Locale; t: Messages; category?: string }) {
  return (
    <article className="group relative flex flex-col gap-4">
      <MediaFrame image={a.image} sizes="(min-width: 1024px) 33vw, 100vw" className="aspect-[3/2] rounded-2xl" imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.04]" />
      <div className="flex flex-wrap gap-x-3 text-xs text-grey-500">
        {category && <span className="eyebrow text-navy-900">{category}</span>}
        {a.readingMinutes && <span>{interpolate(t.guide.readingTime, { minutes: a.readingMinutes })}</span>}
        {a.publishedAt && <time dateTime={a.publishedAt}>{formatDate(a.publishedAt, locale)}</time>}
      </div>
      <h3 className="font-display text-2xl leading-tight text-navy-900">
        <Link href={`/${locale}/blog/${a.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
          {a.title}
        </Link>
      </h3>
      {a.excerpt && <p className="line-clamp-3 text-sm text-grey-700">{a.excerpt}</p>}
    </article>
  );
}

export function FaqList({ items }: { items: { id: string; question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-grey-200 border-y border-grey-200">
      {items.map((f) => (
        <details key={f.id} className="group py-5">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-medium text-navy-900 outline-none focus-visible:underline [&::-webkit-details-marker]:hidden">
            {f.question}
            <span aria-hidden className="mt-1 text-xl leading-none text-gold-700 transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="mt-3 whitespace-pre-line text-grey-700">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

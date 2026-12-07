import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import type { ArticleCard as ArticleCardData, DestinationCard as DestinationData, ProductCard as ProductData } from "@/server/modules/public";
import { countLabel, durationLabel, formatDate, money } from "./format";
import { MediaFrame } from "./Media";

export function productHref(locale: Locale, p: { type: "TOUR" | "EXCURSION"; slug: string }) {
  return `/${locale}/${p.type === "TOUR" ? "tours" : "excursions"}/${p.slug}`;
}

export function ProductCard({ p, locale, t }: { p: ProductData; locale: Locale; t: Messages }) {
  const duration = durationLabel(t, p);
  return (
    <article className="group relative flex flex-col bg-white">
      <MediaFrame image={p.image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="aspect-[4/5] rounded-2xl" imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.04]" label={t.site.noImage} />
      <div className="flex flex-1 flex-col gap-3 pt-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.7rem] tracking-[0.14em] text-grey-500 uppercase rtl:tracking-normal">
          {p.destination && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-3.5" />
              {p.destination.name}
            </span>
          )}
          {duration && (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              {duration}
            </span>
          )}
        </div>
        <h3 className="font-display text-[1.75rem] leading-tight text-navy-900">
          <Link href={productHref(locale, p)} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {p.title}
          </Link>
        </h3>
        {p.summary && <p className="line-clamp-3 text-sm text-grey-700">{p.summary}</p>}
        <p className="mt-auto flex items-baseline justify-between gap-4 border-t border-grey-200 pt-4 text-sm text-charcoal-900">
          {p.fromPrice ? (
            <span>
              <span className="text-grey-500">{t.site.from} </span>
              <bdi className="text-lg font-medium tabular-nums text-navy-900">{money(p.fromPrice, p.currency, locale)}</bdi>
            </span>
          ) : (
            <span className="text-grey-500">{t.site.priceOnRequest}</span>
          )}
          <ArrowUpRight aria-hidden className="size-4 shrink-0 text-navy-900 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100" />
        </p>
      </div>
    </article>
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

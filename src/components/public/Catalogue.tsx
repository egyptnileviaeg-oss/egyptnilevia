import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import {
  applyCatalogueFilters,
  getCategories,
  getDestinations,
  getProductCards,
  type CatalogueFilters,
} from "@/server/modules/public";
import { ProductCard } from "./Cards";
import { LinkPagination } from "./Pagination";

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => (v && /^\d{1,6}$/.test(v) ? Number(v) : undefined);

export function parseFilters(type: CatalogueFilters["type"], sp: Search): CatalogueFilters {
  const duration = one(sp.duration);
  const sort = one(sp.sort);
  return {
    type,
    q: one(sp.q).slice(0, 100) || undefined,
    destination: one(sp.destination) || undefined,
    category: one(sp.category) || undefined,
    duration: (["half-day", "full-day", "multi-day"] as const).find((d) => d === duration),
    minPrice: num(one(sp.min)),
    maxPrice: num(one(sp.max)),
    sort: (["recommended", "price-asc", "price-desc", "newest"] as const).find((s) => s === sort) ?? "recommended",
    page: num(one(sp.page)) ?? 1,
  };
}

function query(f: CatalogueFilters, page?: number) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.destination) p.set("destination", f.destination);
  if (f.category) p.set("category", f.category);
  if (f.duration) p.set("duration", f.duration);
  if (f.minPrice != null) p.set("min", String(f.minPrice));
  if (f.maxPrice != null) p.set("max", String(f.maxPrice));
  if (f.sort && f.sort !== "recommended") p.set("sort", f.sort);
  if (page && page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

const field = "block w-full rounded-[2px] border border-grey-300 bg-white px-3 py-2.5 text-sm text-charcoal-900 outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30";
const label = "mb-1.5 block text-sm font-medium text-charcoal-900";

/** Catalogue for tours or excursions. Filters are a plain GET form, so they work without JavaScript and every result page has a URL. */
export async function Catalogue({ locale, t, filters, path }: { locale: Locale; t: Messages; filters: CatalogueFilters; path: string }) {
  const [cards, destinations, categories] = await Promise.all([
    getProductCards(locale),
    getDestinations(locale),
    getCategories(locale),
  ]);
  const ofType = cards.filter((c) => c.type === filters.type);
  const result = applyCatalogueFilters(cards, filters);
  const applicableCategories = categories.filter((c) => c.appliesTo.length === 0 || c.appliesTo.includes(filters.type));
  const active = query({ ...filters, sort: "recommended" }) !== "";

  if (ofType.length === 0) {
    return (
      <EmptyState
        title={t.catalog.noneYetTitle}
        description={t.catalog.noneYetBody}
        action={<ButtonLink href={`/${locale}/tailor-made-tours`}>{t.catalog.planWithUs}</ButtonLink>}
        className="border border-grey-200 bg-ivory-50"
      />
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <form method="get" action={path} className="space-y-5 self-start border border-grey-200 bg-white p-5" aria-labelledby="filters-title">
        <h2 id="filters-title" className="flex items-center gap-2 font-semibold text-navy-900">
          <SlidersHorizontal aria-hidden className="size-4" />
          {t.catalog.filters}
        </h2>
        <div>
          <label htmlFor="f-q" className={label}>{t.catalog.keyword}</label>
          <input id="f-q" name="q" type="search" defaultValue={filters.q} maxLength={100} className={field} />
        </div>
        <div>
          <label htmlFor="f-destination" className={label}>{t.catalog.destination}</label>
          <select id="f-destination" name="destination" defaultValue={filters.destination ?? ""} className={field}>
            <option value="">{t.catalog.anyDestination}</option>
            {destinations.map((d) => (
              <option key={d.key} value={d.key}>{d.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-category" className={label}>{t.catalog.category}</label>
          <select id="f-category" name="category" defaultValue={filters.category ?? ""} className={field}>
            <option value="">{t.catalog.anyCategory}</option>
            {applicableCategories.map((c) => (
              <option key={c.key} value={c.key}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-duration" className={label}>{t.catalog.duration}</label>
          <select id="f-duration" name="duration" defaultValue={filters.duration ?? ""} className={field}>
            <option value="">{t.catalog.anyDuration}</option>
            {filters.type === "EXCURSION" && <option value="half-day">{t.catalog.halfDay}</option>}
            <option value="full-day">{t.catalog.fullDay}</option>
            <option value="multi-day">{t.catalog.multiDay}</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="f-min" className={label}>{t.catalog.minPrice}</label>
            <input id="f-min" name="min" inputMode="numeric" pattern="[0-9]*" defaultValue={filters.minPrice} className={field} />
          </div>
          <div>
            <label htmlFor="f-max" className={label}>{t.catalog.maxPrice}</label>
            <input id="f-max" name="max" inputMode="numeric" pattern="[0-9]*" defaultValue={filters.maxPrice} className={field} />
          </div>
        </div>
        <div>
          <label htmlFor="f-sort" className={label}>{t.catalog.sort}</label>
          <select id="f-sort" name="sort" defaultValue={filters.sort} className={field}>
            <option value="recommended">{t.catalog.sortRecommended}</option>
            <option value="price-asc">{t.catalog.sortPriceAsc}</option>
            <option value="price-desc">{t.catalog.sortPriceDesc}</option>
            <option value="newest">{t.catalog.sortNewest}</option>
          </select>
        </div>
        <button type="submit" className="w-full rounded-[2px] bg-navy-900 px-4 py-2.5 text-sm font-medium text-ivory-50 hover:bg-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
          {t.catalog.apply}
        </button>
        {active && (
          <Link href={path} className="block text-center text-sm text-blue-600 underline">
            {t.catalog.clear}
          </Link>
        )}
      </form>

      <div>
        <p role="status" className="mb-6 text-sm text-grey-700">
          {result.total === 1 ? t.catalog.resultsOne : interpolate(t.catalog.results, { count: result.total })}
        </p>
        {result.total === 0 ? (
          <EmptyState
            title={t.catalog.emptyTitle}
            description={t.catalog.emptyBody}
            action={<ButtonLink href={`/${locale}/tailor-made-tours`} variant="secondary">{t.catalog.planWithUs}</ButtonLink>}
            className="border border-grey-200"
          />
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((p) => (
              <li key={p.id}>
                <ProductCard p={p} locale={locale} t={t} />
              </li>
            ))}
          </ul>
        )}
        <LinkPagination
          page={result.page}
          total={result.pages}
          href={(n) => `${path}${query(filters, n)}`}
          labels={{
            nav: t.site.resultsPages,
            previous: t.common.previous,
            next: t.common.next,
            page: (n) => interpolate(t.common.page, { page: n, total: result.pages }),
          }}
        />
      </div>
    </div>
  );
}

import Link from "next/link";
import { Compass, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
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
import { siteUrl } from "@/lib/seo";
import { ProductCard, productHref } from "./Cards";
import { JsonLd } from "./JsonLd";
import { LinkPagination } from "./Pagination";
import { SortSelect } from "./SortSelect";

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

/** What a list address shows, for its search metadata: the page number, and whether anything narrows or reorders the list. */
export function listState(f: CatalogueFilters) {
  const { page = 1, type, ...rest } = f;
  return { page, filtered: query({ type, ...rest }) !== "" };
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

const field =
  "block w-full rounded-lg border border-grey-300 bg-white px-3 py-2.5 text-sm text-charcoal-900 outline-none transition-colors focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/25";
const label = "mb-1.5 block text-[0.72rem] font-semibold tracking-[0.14em] text-grey-600 uppercase rtl:tracking-normal";

type Option = { key: string; name: string };

/** The filter fields. Rendered twice (desktop sidebar, mobile drawer), so every id carries a prefix. */
function FilterForm({ id, t, filters, path, destinations, categories, active }: { id: string; t: Messages; filters: CatalogueFilters; path: string; destinations: Option[]; categories: Option[]; active: boolean }) {
  const f = (n: string) => `${id}-${n}`;
  return (
    <form method="get" action={path} className="space-y-5" aria-labelledby={f("title")}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={f("title")} className="flex items-center gap-2 font-display text-xl text-navy-900">
          <SlidersHorizontal aria-hidden className="size-4 text-teal-600" />
          {t.catalog.filters}
        </h2>
        {active && (
          <Link href={path} className="text-sm font-medium text-teal-700 underline-offset-4 hover:underline">
            {t.catalog.resetAll}
          </Link>
        )}
      </div>
      <div>
        <label htmlFor={f("q")} className={label}>{t.catalog.keyword}</label>
        <span className="relative block">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-grey-500" />
          <input id={f("q")} name="q" type="search" defaultValue={filters.q} maxLength={100} className={`${field} ps-9`} />
        </span>
      </div>
      <div>
        <label htmlFor={f("destination")} className={label}>{t.catalog.destination}</label>
        <select id={f("destination")} name="destination" defaultValue={filters.destination ?? ""} className={field}>
          <option value="">{t.catalog.anyDestination}</option>
          {destinations.map((d) => (
            <option key={d.key} value={d.key}>{d.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={f("category")} className={label}>{t.catalog.category}</label>
        <select id={f("category")} name="category" defaultValue={filters.category ?? ""} className={field}>
          <option value="">{t.catalog.anyCategory}</option>
          {categories.map((c) => (
            <option key={c.key} value={c.key}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={f("duration")} className={label}>{t.catalog.duration}</label>
        <select id={f("duration")} name="duration" defaultValue={filters.duration ?? ""} className={field}>
          <option value="">{t.catalog.anyDuration}</option>
          {filters.type === "EXCURSION" && <option value="half-day">{t.catalog.halfDay}</option>}
          <option value="full-day">{t.catalog.fullDay}</option>
          <option value="multi-day">{t.catalog.multiDay}</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={f("min")} className={label}>{t.catalog.minPrice}</label>
          <input id={f("min")} name="min" inputMode="numeric" pattern="[0-9]*" defaultValue={filters.minPrice} className={field} />
        </div>
        <div>
          <label htmlFor={f("max")} className={label}>{t.catalog.maxPrice}</label>
          <input id={f("max")} name="max" inputMode="numeric" pattern="[0-9]*" defaultValue={filters.maxPrice} className={field} />
        </div>
      </div>
      <div>
        <label htmlFor={f("sort")} className={label}>{t.catalog.sort}</label>
        <select id={f("sort")} name="sort" defaultValue={filters.sort} className={field}>
          <option value="recommended">{t.catalog.sortRecommended}</option>
          <option value="price-asc">{t.catalog.sortPriceAsc}</option>
          <option value="price-desc">{t.catalog.sortPriceDesc}</option>
          <option value="newest">{t.catalog.sortNewest}</option>
        </select>
      </div>
      <button type="submit" className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
        {t.catalog.apply}
      </button>
    </form>
  );
}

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
        icon={Compass}
        title={t.catalog.noneYetTitle}
        description={t.catalog.noneYetBody}
        action={<ButtonLink href={`/${locale}/tailor-made-tours`}>{t.catalog.planWithUs}</ButtonLink>}
        className="rounded-2xl border border-grey-200 bg-grey-50"
      />
    );
  }

  const durations = { "half-day": t.catalog.halfDay, "full-day": t.catalog.fullDay, "multi-day": t.catalog.multiDay } as const;
  const usd = (n: number) => `$${n}`;
  const chips: { label: string; without: CatalogueFilters }[] = [];
  if (filters.q) chips.push({ label: `“${filters.q}”`, without: { ...filters, q: undefined } });
  const dest = destinations.find((d) => d.key === filters.destination);
  if (dest) chips.push({ label: dest.name, without: { ...filters, destination: undefined } });
  const cat = applicableCategories.find((c) => c.key === filters.category);
  if (cat) chips.push({ label: cat.name, without: { ...filters, category: undefined } });
  if (filters.duration) chips.push({ label: durations[filters.duration], without: { ...filters, duration: undefined } });
  if (filters.minPrice != null) chips.push({ label: `≥ ${usd(filters.minPrice)}`, without: { ...filters, minPrice: undefined } });
  if (filters.maxPrice != null) chips.push({ label: `≤ ${usd(filters.maxPrice)}`, without: { ...filters, maxPrice: undefined } });

  const sorts = [
    ["recommended", t.catalog.sortRecommended],
    ["price-asc", t.catalog.sortPriceAsc],
    ["price-desc", t.catalog.sortPriceDesc],
    ["newest", t.catalog.sortNewest],
  ] as const;
  const formProps = { t, filters, path, destinations, categories: applicableCategories, active };

  return (
    <div className="grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="hidden self-start rounded-2xl border border-grey-200 bg-white p-6 shadow-[0_10px_30px_-24px_rgba(7,27,48,0.4)] lg:sticky lg:top-28 lg:block">
        <FilterForm id="fd" {...formProps} />
      </aside>

      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-grey-200 pb-5">
          <p role="status" className="font-display text-xl text-navy-900">
            {result.total === 1 ? t.catalog.resultsOne : interpolate(t.catalog.results, { count: result.total })}
          </p>
          <div className="flex items-center gap-3">
            <details className="group lg:hidden">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-full border border-grey-300 bg-white px-4 py-2 text-sm font-medium text-navy-900 [&::-webkit-details-marker]:hidden">
                <SlidersHorizontal aria-hidden className="size-4" />
                {t.catalog.filters}
                {chips.length > 0 && <span className="rounded-full bg-teal-600 px-1.5 text-xs text-white">{chips.length}</span>}
              </summary>
              <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/50">
                <div className="h-full w-[min(24rem,100%)] overflow-y-auto bg-white p-6 shadow-2xl">
                  <FilterForm id="fm" {...formProps} />
                </div>
              </div>
            </details>
            <SortSelect
              id="sort-top"
              label={t.catalog.sort}
              value={filters.sort ?? "recommended"}
              options={sorts.map(([value, l]) => ({ value, label: l, href: `${path}${query({ ...filters, sort: value, page: 1 })}` }))}
            />
          </div>
        </div>
        {chips.length > 0 && (
          <ul aria-label={t.catalog.activeFilters} className="mb-6 flex flex-wrap items-center gap-2">
            {chips.map((c) => (
              <li key={c.label}>
                <Link
                  href={`${path}${query({ ...c.without, page: 1 })}`}
                  aria-label={interpolate(t.catalog.removeFilter, { filter: c.label })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-teal-600/30 bg-teal-600/5 px-3 py-1.5 text-sm text-navy-900 hover:border-teal-600"
                >
                  {c.label}
                  <X aria-hidden className="size-3.5" />
                </Link>
              </li>
            ))}
            <li>
              <Link href={path} className="px-2 text-sm font-medium text-teal-700 underline-offset-4 hover:underline">
                {t.catalog.resetAll}
              </Link>
            </li>
          </ul>
        )}
        {result.total === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t.catalog.emptyTitle}
            description={t.catalog.emptyBody}
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <ButtonLink href={path}>{t.catalog.resetAll}</ButtonLink>
                <ButtonLink href={`/${locale}/tailor-made-tours`} variant="secondary">{t.catalog.planWithUs}</ButtonLink>
              </div>
            }
            className="rounded-2xl border border-dashed border-grey-300 bg-grey-50"
          />
        ) : (
          <>
          {/* Keeps the heading order right on phones, where the filter heading is folded away. */}
          <h2 className="sr-only">{filters.type === "TOUR" ? t.catalog.toursTitle : t.catalog.excursionsTitle}</h2>
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@type": "ItemList",
              itemListElement: result.items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: siteUrl(productHref(locale, p)), name: p.title })),
            }}
          />
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((p, i) => (
              <li key={p.id}>
                <ProductCard p={p} locale={locale} t={t} priority={i === 0} />
              </li>
            ))}
          </ul>
          </>
        )}
        <div className="mt-10">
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
    </div>
  );
}

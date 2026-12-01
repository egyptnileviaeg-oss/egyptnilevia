import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { SearchX } from "lucide-react";
import { ArticleCard, DestinationCard, ProductCard } from "@/components/public/Cards";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { getArticleCards, getDestinations, getProductCards } from "@/server/modules/public";
import { searchContent } from "@/server/modules/public/search";

type Props = PageProps<"/[locale]/search">;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  // Result pages are not indexed; the search form page itself is.
  return {
    title: t.search.title,
    alternates: sameInAll(locale, "/search"),
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.search.title }]}
        title={t.search.title}
      >
        <Suspense fallback={<SearchForm locale={locale} t={t} />}>
          {searchParams.then((sp) => (
            <SearchForm locale={locale} t={t} q={one(sp.q)} />
          ))}
        </Suspense>
      </PageHeader>
      <div className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          {searchParams.then((sp) => (
            <Results locale={locale} t={t} q={one(sp.q).slice(0, 100)} />
          ))}
        </Suspense>
      </div>
    </>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function SearchForm({ locale, t, q = "" }: { locale: Locale; t: Messages; q?: string }) {
  return (
    <form
      role="search"
      action={`/${locale}/search`}
      method="get"
      className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row"
    >
      <label htmlFor="search-q" className="sr-only">
        {t.search.label}
      </label>
      <input
        id="search-q"
        name="q"
        type="search"
        defaultValue={q}
        maxLength={100}
        placeholder={t.search.placeholder}
        className="block h-12 w-full rounded-[2px] border border-grey-300 bg-white px-4 text-charcoal-900 outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30"
      />
      <button
        type="submit"
        className="inline-flex h-12 shrink-0 items-center justify-center rounded-[2px] bg-navy-900 px-6 text-sm font-medium text-ivory-50 hover:bg-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      >
        {t.search.button}
      </button>
    </form>
  );
}

async function Results({ locale, t, q }: { locale: Locale; t: Messages; q: string }) {
  if (!q.trim()) return <p className="text-grey-700">{t.search.prompt}</p>;
  const [products, destinations, articles] = await Promise.all([
    getProductCards(locale),
    getDestinations(locale),
    getArticleCards(locale),
  ]);
  const r = searchContent(q, { products, destinations, articles });
  if (r.total === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={interpolate(t.search.noResults, { query: q })}
        description={t.search.noResultsBody}
        className="border border-grey-200"
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href={`/${locale}/destinations`} variant="secondary">
              {t.nav.destinations}
            </ButtonLink>
            <ButtonLink href={`/${locale}/contact`} variant="ghost">
              {t.pages.contactUs}
            </ButtonLink>
          </div>
        }
      />
    );
  }
  return (
    <div className="space-y-14">
      <p role="status" className="text-grey-700">
        {interpolate(t.search.results, { count: r.total, query: q })}
      </p>
      <Group id="r-tours" title={t.search.groupTours} show={r.tours.length > 0}>
        {r.tours.map((p) => (
          <li key={p.id}>
            <ProductCard p={p} locale={locale} t={t} />
          </li>
        ))}
      </Group>
      <Group id="r-excursions" title={t.search.groupExcursions} show={r.excursions.length > 0}>
        {r.excursions.map((p) => (
          <li key={p.id}>
            <ProductCard p={p} locale={locale} t={t} />
          </li>
        ))}
      </Group>
      <Group id="r-destinations" title={t.search.groupDestinations} show={r.destinations.length > 0}>
        {r.destinations.map((d) => (
          <li key={d.id}>
            <DestinationCard d={d} locale={locale} t={t} />
          </li>
        ))}
      </Group>
      <Group id="r-articles" title={t.search.groupArticles} show={r.articles.length > 0}>
        {r.articles.map((a) => (
          <li key={a.id}>
            <ArticleCard a={a} locale={locale} t={t} />
          </li>
        ))}
      </Group>
    </div>
  );
}

function Group({
  id,
  title,
  show,
  children,
}: {
  id: string;
  title: string;
  show: boolean;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-display-md font-display text-navy-900">
        {title}
      </h2>
      <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import { ArticleCard } from "@/components/public/Cards";
import { PageHeader } from "@/components/public/PageHeader";
import { LinkPagination } from "@/components/public/Pagination";
import { EmptyState, Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { cn } from "@/lib/cn";
import { pagedMeta, pageMeta } from "@/lib/seo";
import { getArticleCards, getArticleCategories } from "@/server/modules/public";
import { BLOG_PAGE_SIZE } from "@/server/modules/public/constants";
import { normalizeText } from "@/server/modules/public/search";
import { MediaFrame } from "@/components/public/Media";

type Props = PageProps<"/[locale]/blog">;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const sp = await searchParams;
  const page = Number(one(sp.page)) || 1;
  return pagedMeta(pageMeta({ locale, siteName: t.meta.siteName, ...t.seo.blog, path: "/blog" }), {
    locale,
    path: "/blog",
    page,
    filtered: !!(one(sp.category) || one(sp.q)),
    label: interpolate(t.seo.pageNumber, { page }),
  });
}

export default async function TravelGuidePage({ searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        dark
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.lux.blog.title }]}
        eyebrow={t.lux.blog.eyebrow}
        title={t.lux.blog.title}
        intro={t.lux.blog.intro}
      />
      <Suspense fallback={<ListSkeleton />}>
        {searchParams.then((sp) => (
          <Articles locale={locale} t={t} category={one(sp.category)} q={one(sp.q).trim().slice(0, 100)} page={Number(one(sp.page)) || 1} />
        ))}
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Articles({
  locale,
  t,
  category,
  q,
  page,
}: {
  locale: Locale;
  t: Messages;
  category: string;
  q: string;
  page: number;
}) {
  const [categories, all] = await Promise.all([getArticleCategories(locale), getArticleCards(locale)]);
  const active = categories.find((c) => c.key === category);
  const needle = normalizeText(q);
  const list = (active ? all.filter((a) => a.categoryKey === active.key) : all).filter(
    (a) => !needle || normalizeText(`${a.title} ${a.excerpt ?? ""}`).includes(needle),
  );
  // The featured story leads the first unfiltered page.
  const lead = !active && !q && page <= 1 ? (list.find((a) => a.isFeatured) ?? null) : null;
  const pages = Math.max(1, Math.ceil(list.length / BLOG_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const shown = list.filter((a) => a.id !== lead?.id).slice((current - 1) * BLOG_PAGE_SIZE, current * BLOG_PAGE_SIZE);
  const names = Object.fromEntries(categories.map((c) => [c.key, c.name]));
  const base = `/${locale}/blog`;
  const href = (p: number) => {
    const qs = new URLSearchParams();
    if (active) qs.set("category", active.key);
    if (q) qs.set("q", q);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <div className="container-page py-12 lg:py-16">
      {lead && (
        <Link
          href={`/${locale}/blog/${lead.slug}`}
          className="group mb-14 grid overflow-hidden rounded-3xl border border-grey-200 bg-white lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
        >
          <MediaFrame image={lead.image} sizes="(min-width: 1024px) 60vw, 100vw" priority className="aspect-[16/10] lg:aspect-auto lg:min-h-96" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
          <span className="flex flex-col justify-center p-8 lg:p-12">
            <span className="text-[0.72rem] font-semibold tracking-[0.2em] text-gold-700 uppercase rtl:tracking-normal">{t.lux.blog.featured}</span>
            <span className="mt-4 font-display text-4xl leading-tight text-navy-900 group-hover:text-teal-600">{lead.title}</span>
            {lead.excerpt && <span className="mt-4 line-clamp-4 text-grey-600">{lead.excerpt}</span>}
          </span>
        </Link>
      )}
      <form role="search" action={base} className="mb-8 flex max-w-xl gap-2">
        {active && <input type="hidden" name="category" value={active.key} />}
        <label htmlFor="blog-q" className="sr-only">
          {t.lux.blog.search}
        </label>
        <input
          id="blog-q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t.lux.blog.search}
          className="h-11 flex-1 rounded-full border border-grey-300 bg-white px-5 text-sm outline-none focus:border-teal-600"
        />
        <button type="submit" className="h-11 rounded-full bg-navy-900 px-6 text-sm font-medium text-white hover:bg-navy-800">
          {t.lux.blog.searchButton}
        </button>
      </form>
      {categories.length > 0 && (
        <nav aria-label={t.guide.themes}>
          <ul className="flex flex-wrap gap-2">
            {[{ key: "", name: t.guide.all }, ...categories].map((c) => {
              const selected = (active?.key ?? "") === c.key;
              return (
                <li key={c.key || "all"}>
                  <Link
                    href={c.key ? `${base}?category=${c.key}` : base}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center rounded-full border px-4 text-sm transition-colors",
                      selected
                        ? "border-navy-900 bg-navy-900 text-ivory-50"
                        : "border-grey-300 text-charcoal-900 hover:border-navy-900",
                    )}
                  >
                    {c.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      {active?.description && <p className="mt-6 max-w-3xl text-grey-700">{active.description}</p>}
      {shown.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={q ? t.lux.blog.noResults : t.guide.emptyTitle}
          description={q ? "" : t.guide.emptyBody}
          className="mt-10 border border-grey-200"
        />
      ) : (
        <ul className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((a) => (
            <li key={a.id}>
              <ArticleCard a={a} locale={locale} t={t} category={names[a.categoryKey]} />
            </li>
          ))}
        </ul>
      )}
      <LinkPagination
        page={current}
        total={pages}
        href={href}
        labels={{
          nav: t.site.resultsPages,
          previous: t.common.previous,
          next: t.common.next,
          page: (n) => interpolate(t.common.page, { page: n, total: pages }),
        }}
      />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="container-page grid grid-cols-1 gap-8 py-12 md:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/2] w-full" />
      ))}
    </div>
  );
}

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
import { sameInAll } from "@/lib/seo";
import { getArticleCards, getArticleCategories } from "@/server/modules/public";

type Props = PageProps<"/[locale]/travel-guide">;
const PER_PAGE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.guide.title, description: t.guide.intro, alternates: sameInAll(locale, "/travel-guide") };
}

export default async function TravelGuidePage({ searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.guide.title }]}
        title={t.guide.title}
        intro={t.guide.intro}
      />
      <Suspense fallback={<ListSkeleton />}>
        {searchParams.then((sp) => (
          <Articles locale={locale} t={t} category={one(sp.category)} page={Number(one(sp.page)) || 1} />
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
  page,
}: {
  locale: Locale;
  t: Messages;
  category: string;
  page: number;
}) {
  const [categories, all] = await Promise.all([getArticleCategories(locale), getArticleCards(locale)]);
  const active = categories.find((c) => c.key === category);
  const list = active ? all.filter((a) => a.categoryKey === active.key) : all;
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const current = Math.min(Math.max(1, page), pages);
  const shown = list.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const names = Object.fromEntries(categories.map((c) => [c.key, c.name]));
  const base = `/${locale}/travel-guide`;
  const href = (p: number) => {
    const q = new URLSearchParams();
    if (active) q.set("category", active.key);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <div className="container-page py-12 lg:py-16">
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
          title={t.guide.emptyTitle}
          description={t.guide.emptyBody}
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

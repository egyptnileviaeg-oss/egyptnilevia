import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { RichText } from "@/components/content/RichText";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { alternates } from "@/lib/seo";
import { getArticleCards, getArticleCategories, getDestinations, getPage, getPageHero } from "@/server/modules/public";
import { THEMES, type ThemeKey } from "@/server/modules/public/constants";
import { ArticleCard, DestinationCard } from "./Cards";
import { PhotoCarousel } from "./Gallery";
import { galleryLabels } from "./gallery-labels";
import { PageHeader } from "./PageHeader";
import type { PublicImage } from "@/server/modules/public";

/** The page's photo carousel (uploaded in Content > Pages), shown under the text when it has photos. */
export function PageCarousel({ images, t }: { images: PublicImage[]; t: Messages }) {
  if (images.length === 0) return null;
  return (
    <div className="mx-auto mt-12 max-w-5xl">
      <PhotoCarousel images={images} labels={galleryLabels(t)} />
    </div>
  );
}

/**
 * Pages whose text is a CMS `Page` record (about, themes, how to pay). A page only exists in the
 * languages where its translation is published; elsewhere the route answers 404.
 */
export async function cmsPageMetadata(key: string, path: string): Promise<Metadata> {
  const { locale } = await getMessages();
  const page = await getPage(locale, key);
  if (!page) notFound();
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? undefined,
    alternates: alternates(locale, (l) => (page.locales.includes(l) ? `/${l}${path}` : null)),
  };
}

export function PageSkeleton() {
  return (
    <div className="container-page space-y-4 py-14" aria-hidden>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-4 w-full max-w-2xl" />
      <Skeleton className="h-4 w-full max-w-xl" />
    </div>
  );
}

/** Body text column with the shared reading measure. */
export function Prose({ children }: { children: ReactNode }) {
  return <div className="max-w-3xl">{children}</div>;
}

export async function CmsPage({
  pageKey,
  locale,
  t,
  children,
}: {
  pageKey: string;
  locale: Locale;
  t: Messages;
  children?: ReactNode;
}) {
  const page = await getPage(locale, pageKey);
  if (!page) notFound();
  return (
    <>
      <PageHeader
        dark
        image={page.hero}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: page.title }]}
        title={page.title}
        intro={page.seoDescription}
      />
      <div className="container-page py-12 lg:py-16">
        <Prose>
          <RichText doc={page.body} className="text-[1.05rem] leading-[1.85]" />
        </Prose>
        <PageCarousel images={page.gallery} t={t} />
        {children}
      </div>
    </>
  );
}

const THEME_HERO = { "red-sea": "redSea", deserts: "deserts", "the-nile": "nile", heritage: "heritage" } as const satisfies Record<ThemeKey, string>;

/** A theme page: editorial text, the destinations where the theme is lived and its travel-guide articles. */
export function ThemeRoute({ theme }: { theme: ThemeKey }) {
  return async function Theme() {
    const { locale, t } = await getMessages();
    if (!(await getPage(locale, theme))) notFound();
    return (
      <Suspense fallback={<PageSkeleton />}>
        <ThemeContent theme={theme} locale={locale} t={t} />
      </Suspense>
    );
  };
}

async function ThemeContent({ theme, locale, t }: { theme: ThemeKey; locale: Locale; t: Messages }) {
  const page = await getPage(locale, theme);
  if (!page) notFound();
  const [categories, articles, destinations, banner] = await Promise.all([
    getArticleCategories(locale),
    getArticleCards(locale),
    getDestinations(locale),
    getPageHero(THEME_HERO[theme]),
  ]);
  const category = categories.find((c) => c.key === theme);
  const themeArticles = articles.filter((a) => a.categoryKey === theme).slice(0, 6);
  const keys: readonly string[] = THEMES[theme].destinations;
  const places = destinations.filter((d) => keys.includes(d.key));
  return (
    <>
      <PageHeader
        hero
        image={banner ?? page.hero}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: page.title }]}
        title={page.title}
        intro={page.seoDescription}
      />
      <div className="container-page py-12 lg:py-16">
        <Prose>
          <RichText doc={page.body} className="text-[1.05rem] leading-[1.85]" />
        </Prose>
        <PageCarousel images={page.gallery} t={t} />
      </div>
      {places.length > 0 && (
        <section aria-labelledby="theme-places" className="bg-ivory-50 py-14 lg:py-20">
          <div className="container-page">
            <h2 id="theme-places" className="font-display text-display-md text-navy-900">
              {t.guide.themeDestinations}
            </h2>
            <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {places.map((d) => (
                <li key={d.id}>
                  <DestinationCard d={d} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section aria-labelledby="theme-articles" className="container-page py-14 lg:py-20">
        <h2 id="theme-articles" className="font-display text-display-md text-navy-900">
          {t.guide.articlesOnTheme}
        </h2>
        {themeArticles.length > 0 ? (
          <>
            <ul className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
              {themeArticles.map((a) => (
                <li key={a.id}>
                  <ArticleCard a={a} locale={locale} t={t} />
                </li>
              ))}
            </ul>
            {category && (
              <ButtonLink href={`/${locale}/blog?category=${theme}`} variant="secondary" className="mt-10">
                {t.site.viewAll}
              </ButtonLink>
            )}
          </>
        ) : (
          <EmptyState title={t.guide.themeNoArticles} className="mt-6 border border-grey-200" />
        )}
      </section>
    </>
  );
}

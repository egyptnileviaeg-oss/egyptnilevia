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
      <ThemeCards doc={page.body} />
      <div className="container-page pb-4">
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

type Node = { type?: string; content?: Node[]; text?: string };
const plain = (n: Node): string => n.text ?? (n.content ?? []).map(plain).join("");

/**
 * Theme page text as luxury cards: the opening paragraphs become a lead panel, and every heading with
 * the text under it becomes a numbered card. Wording comes unchanged from the page in Website Pages.
 */
function ThemeCards({ doc }: { doc: unknown }) {
  const nodes = ((doc as Node | null)?.content ?? []) as Node[];
  const lead: Node[] = [];
  const cards: { title: string; body: Node[] }[] = [];
  for (const n of nodes) {
    if (n.type === "heading") cards.push({ title: plain(n), body: [] });
    else if (cards.length) cards.at(-1)!.body.push(n);
    else lead.push(n);
  }
  return (
    <section className="bg-grey-50 py-12 lg:py-16">
      <div className="container-page">
        {lead.length > 0 && (
          <div className="relative overflow-hidden rounded-[28px] border border-gold-500/50 bg-white px-6 py-8 shadow-[0_24px_50px_-36px_rgba(7,28,46,0.6)] sm:px-10 sm:py-10">
            <span aria-hidden className="absolute inset-y-0 start-0 w-1.5 bg-gradient-to-b from-gold-400 via-gold-500 to-gold-700" />
            <RichText doc={{ type: "doc", content: lead }} className="max-w-4xl text-[1.15rem] leading-[1.85] text-navy-900" />
          </div>
        )}
        {cards.length > 0 && (
          <ol className="mt-8 grid gap-6 md:grid-cols-2">
            {cards.map((c, i) => (
              <li
                key={c.title + i}
                className="group relative flex flex-col overflow-hidden rounded-[24px] border border-grey-200 bg-white p-7 shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)] transition duration-300 hover:-translate-y-1 hover:border-gold-500/60 hover:shadow-[0_28px_50px_-34px_rgba(7,28,46,0.75)] sm:p-8"
              >
                <span aria-hidden className="flex size-12 items-center justify-center rounded-full border border-gold-500/70 bg-navy-950 font-display text-lg text-gold-400">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h2 className="mt-5 text-[1.6rem] leading-snug font-semibold text-navy-900">{c.title}</h2>
                <span aria-hidden className="mt-4 block h-px w-16 bg-gold-500" />
                <RichText doc={{ type: "doc", content: c.body }} className="mt-4 leading-[1.8] text-grey-700" />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

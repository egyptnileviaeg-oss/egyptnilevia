import { photoSrcSet } from "@/lib/photo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Compass, HeartHandshake, ReceiptText } from "lucide-react";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { cmsPageMetadata, PageCarousel, PageSkeleton } from "@/components/public/ContentPages";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getPage, getPageHero, getReels, getTourGuides } from "@/server/modules/public";
import { ReelCarousel } from "@/components/public/ReelCarousel";
import { reelLabels } from "@/components/public/reel-labels";

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("about", "/about");
}

export default async function AboutPage() {
  const { locale, t } = await getMessages();
  if (!(await getPage(locale, "about"))) notFound();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <About locale={locale} t={t} />
    </Suspense>
  );
}

/** About Us (D-065): photo header, real figures from the catalogue, the CMS text, values and a closing call to action. */
async function About({ locale, t }: { locale: Locale; t: Messages }) {
  const [page, reels, banner, guides] = await Promise.all([
    getPage(locale, "about"),
    getReels(locale, 9, "about"),
    getPageHero("about"),
    getTourGuides(locale).catch(() => []),
  ]);
  if (!page) notFound();
  const p = t.pages;
  const pillars = [
    [Compass, p.aboutPillar1Title, p.aboutPillar1Body],
    [HeartHandshake, p.aboutPillar2Title, p.aboutPillar2Body],
    [ReceiptText, p.aboutPillar3Title, p.aboutPillar3Body],
  ] as const;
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
      <section className="container-page py-14 lg:py-20">
        <div className="mx-auto max-w-3xl">
          <RichText doc={page.body} className="text-[1.075rem] leading-[1.85]" />
        </div>
        <PageCarousel images={page.gallery} t={t} />
      </section>
      {reels.length > 0 && (
        <section aria-labelledby="about-videos" className="container-page pb-14 lg:pb-20">
          <h2
            id="about-videos"
            className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900"
          >
            {p.aboutVideosTitle}
          </h2>
          <ReelCarousel reels={reels} labels={reelLabels(t)} />
        </section>
      )}
      {guides.length > 0 && (
        <section aria-labelledby="about-guides" className="container-page pb-14 lg:pb-20">
          <h2
            id="about-guides"
            className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900"
          >
            {p.aboutGuidesTitle}
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-grey-700">{p.aboutGuidesIntro}</p>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g) => (
              <li
                key={g.id}
                className="overflow-hidden rounded-2xl border border-grey-200 bg-white shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)]"
              >
                <div className="aspect-[4/3] bg-grey-100">
                  {g.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={g.photo.url}
                      srcSet={photoSrcSet(g.photo.url, g.photo.width)}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      alt={g.photo.alt || g.name}
                      loading="lazy"
                      className="size-full object-cover"
                      style={g.photo.position ? { objectPosition: g.photo.position } : undefined}
                    />
                  )}
                </div>
                <div className="p-6">
                  <h3 className="font-display text-2xl text-navy-900">{g.name}</h3>
                  {g.role && <p className="mt-1 font-medium text-teal-700">{g.role}</p>}
                  {(g.languages || g.years) && (
                    <p className="mt-3 text-sm text-grey-600">
                      {g.languages && (
                        <span>
                          {p.guideLanguages}: {g.languages}
                        </span>
                      )}
                      {g.languages && g.years ? " · " : ""}
                      {g.years ? `${g.years} ${p.guideYears}` : ""}
                    </p>
                  )}
                  {g.bio && <p className="mt-3 leading-relaxed whitespace-pre-line text-grey-700">{g.bio}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="about-values" className="bg-grey-50 py-14 lg:py-20">
        <div className="container-page">
          <h2
            id="about-values"
            className="max-w-2xl font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900"
          >
            {p.aboutPillarsTitle}
          </h2>
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {pillars.map(([Icon, title, body]) => (
              <li
                key={title}
                className="rounded-2xl border border-grey-200 bg-white p-7 shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)]"
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-navy-950 text-gold-400">
                  <Icon aria-hidden className="size-5" />
                </span>
                <h3 className="mt-5 font-display text-2xl text-navy-900">{title}</h3>
                <p className="mt-2 leading-relaxed text-grey-700">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="bg-navy-950 py-16 text-white lg:py-20">
        <div className="container-page flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight">{p.aboutCtaTitle}</h2>
            <p className="mt-3 text-lg text-white/80">{p.aboutCtaBody}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={`/${locale}/tailor-made-tours`} variant="light">
              {t.home.ctaDesign}
            </ButtonLink>
            <ButtonLink href={`/${locale}/contact`} variant="inverse">
              {t.pages.contactUs}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

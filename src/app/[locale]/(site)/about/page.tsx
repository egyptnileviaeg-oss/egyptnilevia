import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Compass, HeartHandshake, ReceiptText } from "lucide-react";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { cmsPageMetadata, PageCarousel, PageSkeleton } from "@/components/public/ContentPages";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { locales, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getDestinations, getPage, getProductCards, getReels } from "@/server/modules/public";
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
  const [page, destinations, cards, reels] = await Promise.all([
    getPage(locale, "about"),
    getDestinations(locale),
    getProductCards(locale),
    getReels(locale, 9, "about"),
  ]);
  if (!page) notFound();
  const p = t.pages;
  const stats = [
    [destinations.length, p.aboutStatDestinations],
    [cards.filter((c) => c.type === "TOUR").length, p.aboutStatTours],
    [cards.filter((c) => c.type === "EXCURSION").length, p.aboutStatExcursions],
    [locales.length, p.aboutStatLanguages],
  ].filter(([n]) => Number(n) > 0) as [number, string][];
  const pillars = [
    [Compass, p.aboutPillar1Title, p.aboutPillar1Body],
    [HeartHandshake, p.aboutPillar2Title, p.aboutPillar2Body],
    [ReceiptText, p.aboutPillar3Title, p.aboutPillar3Body],
  ] as const;
  return (
    <>
      <PageHeader
        dark
        image={page.hero}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: page.title }]}
        eyebrow={p.aboutEyebrow}
        title={page.title}
        intro={page.seoDescription}
      />
      {stats.length > 0 && (
        <div className="border-b border-grey-200 bg-white">
          <dl className="container-page grid grid-cols-2 gap-6 py-10 md:grid-cols-4">
            {stats.map(([n, label]) => (
              <div key={label} className="border-s border-gold-500/60 ps-5">
                <dt className="text-sm text-grey-600">{label}</dt>
                <dd className="mt-1 font-display text-5xl leading-none text-navy-900 tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <section className="container-page py-14 lg:py-20">
        <div className="mx-auto max-w-3xl">
          <RichText doc={page.body} className="text-[1.075rem] leading-[1.85]" />
        </div>
        <PageCarousel images={page.gallery} t={t} />
      </section>
      {reels.length > 0 && (
        <section aria-labelledby="about-videos" className="container-page pb-14 lg:pb-20">
          <h2 id="about-videos" className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900">
            {p.aboutVideosTitle}
          </h2>
          <ReelCarousel reels={reels} labels={reelLabels(t)} />
        </section>
      )}
      <section aria-labelledby="about-values" className="bg-grey-50 py-14 lg:py-20">
        <div className="container-page">
          <h2 id="about-values" className="max-w-2xl font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900">
            {p.aboutPillarsTitle}
          </h2>
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {pillars.map(([Icon, title, body]) => (
              <li key={title} className="rounded-2xl border border-grey-200 bg-white p-7 shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)]">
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
            <ButtonLink href={`/${locale}/tailor-made-tours`} variant="light">{t.home.ctaDesign}</ButtonLink>
            <ButtonLink href={`/${locale}/contact`} variant="inverse">
              {t.pages.contactUs}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

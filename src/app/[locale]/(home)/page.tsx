import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { getMessages } from "@/i18n/dictionary";
import { localeInfo, locales } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: { absolute: `${t.meta.siteName} — ${t.home.heroTitle}` },
    description: t.meta.description,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries([
        ...locales.map((l) => [localeInfo[l].hreflang, `/${l}`]),
        ["x-default", "/en"],
      ]),
    },
  };
}

/**
 * Phase 1 homepage: brand hero only. The full 13-section homepage (video hero, featured tours,
 * destinations, reviews, reels, journal, newsletter) is built in Phase 3 from `HomepageSection` records.
 * Copy here comes from the UI message catalog and moves to the CMS in Phase 3.
 */
export default async function HomePage() {
  const { locale, t } = await getMessages();
  return (
    <section className="relative isolate flex min-h-[88svh] items-end overflow-hidden bg-navy-950 text-ivory-50">
      {/* Flat navy until licensed hero photography/video exists (Q8). */}
      <div className="container-page pt-40 pb-20 lg:pb-28">
        <div className="max-w-4xl">
          <p className="eyebrow mb-6 flex items-center gap-4 text-ivory-50/80">
            <span aria-hidden className="h-px w-10 bg-gold-500" />
            {t.home.eyebrow}
          </p>
          <h1 className="text-display-xl text-balance">{t.home.heroTitle}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ivory-50/85 lg:text-xl">
            {t.home.heroBody}
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <ButtonLink href={`/${locale}/tours`} variant="light" size="lg">
              {t.home.ctaExplore}
            </ButtonLink>
            <ButtonLink href={`/${locale}/tailor-made-tours`} variant="inverse" size="lg">
              {t.home.ctaDesign}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

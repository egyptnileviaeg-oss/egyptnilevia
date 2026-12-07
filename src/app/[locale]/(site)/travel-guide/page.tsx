import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { Breadcrumbs } from "@/components/public/PageHeader";
import { MediaFrame } from "@/components/public/Media";
import { EmptyState, Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { getGuideCards } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.lux.guide.title, description: t.lux.guide.intro, alternates: sameInAll(locale, "/travel-guide") };
}

/** Travel Guide landing (D-064): every published city guide, featured guides first. */
export default async function TravelGuidePage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <header className="relative isolate overflow-hidden bg-navy-950 text-white">
        <span aria-hidden className="absolute -end-32 -top-32 -z-10 size-[28rem] rounded-full bg-teal-600/25 blur-3xl" />
        <div className="container-page pt-32 pb-16 lg:pt-40 lg:pb-24">
          <div className="text-white/75 [&_a:hover]:text-white [&_span]:text-white/75">
            <Breadcrumbs light label={t.site.breadcrumb} items={[{ href: `/${locale}`, label: t.nav.home }, { label: t.lux.nav.travelGuide }]} />
          </div>
          <p className="mt-10 flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] text-gold-400 uppercase rtl:tracking-normal">
            <span aria-hidden className="h-px w-8 bg-gold-500" />
            {t.lux.guide.eyebrow}
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.8rem,6vw,5.2rem)] leading-[1.02] text-balance">{t.lux.guide.title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/78">{t.lux.guide.intro}</p>
        </div>
      </header>
      <Suspense fallback={<GridSkeleton />}>
        <Guides locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Guides({ locale, t }: { locale: Locale; t: Messages }) {
  const guides = await getGuideCards(locale);
  if (guides.length === 0)
    return (
      <div className="container-page py-16">
        <EmptyState icon={BookOpen} title={t.lux.guide.emptyTitle} description={t.lux.guide.emptyBody} className="border border-grey-200" />
        <p className="mt-6 text-center">
          <Link href={`/${locale}/destinations`} className="font-medium text-teal-600 underline-offset-4 hover:underline">
            {t.nav.destinations}
          </Link>
        </p>
      </div>
    );
  const [lead, ...rest] = guides;
  return (
    <div className="container-page py-14 lg:py-20">
      <Link
        href={`/${locale}/travel-guide/${lead!.slug}`}
        className="group relative grid overflow-hidden rounded-3xl bg-navy-950 text-white outline-none focus-visible:ring-2 focus-visible:ring-teal-600 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
      >
        <MediaFrame
          image={lead!.image}
          sizes="(min-width: 1024px) 60vw, 100vw"
          priority
          className="aspect-[16/10] lg:aspect-auto lg:min-h-[28rem]"
          imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
        />
        <div className="flex flex-col justify-center p-8 lg:p-12">
          {lead!.isFeatured && (
            <span className="self-start rounded-full border border-gold-500/60 px-3 py-1 text-xs text-gold-400">{t.lux.guide.featured}</span>
          )}
          <h2 className="mt-5 font-display text-5xl leading-none">{lead!.title}</h2>
          {lead!.excerpt && <p className="mt-5 line-clamp-4 leading-relaxed text-white/78">{lead!.excerpt}</p>}
          <span className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-gold-400">
            {t.lux.guide.readGuide}
            <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
          </span>
        </div>
      </Link>
      {rest.length > 0 && (
        <>
          <h2 className="mt-16 font-display text-3xl text-navy-900">{t.lux.guide.allGuides}</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/${locale}/travel-guide/${g.slug}`}
                  className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-navy-950 text-white outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <MediaFrame
                    image={g.image}
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="absolute! inset-0"
                    imgClassName="transition-transform duration-700 group-hover:scale-[1.05]"
                  />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/20 to-transparent" />
                  <span className="absolute inset-x-0 bottom-0 p-6">
                    <span className="block font-display text-4xl leading-none">{g.city}</span>
                    {g.excerpt && <span className="mt-3 line-clamp-2 block text-sm text-white/80">{g.excerpt}</span>}
                    <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-gold-400">
                      {t.lux.guide.readGuide}
                      <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="container-page grid gap-6 py-14 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
      ))}
    </div>
  );
}

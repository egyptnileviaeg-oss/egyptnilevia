import type { Metadata } from "next";
import { ArrowRight, Briefcase, Check, Users } from "lucide-react";
import Link from "next/link";
import { MediaFrame } from "@/components/public/Media";
import { PageHeader } from "@/components/public/PageHeader";
import { ReelCarousel } from "@/components/public/ReelCarousel";
import { reelLabels } from "@/components/public/reel-labels";
import { TransferCard, TransferRequest, videoReels } from "@/components/public/TransferBlocks";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { sameInAll } from "@/lib/seo";
import { getDestinations, getPageHero, getTransfers } from "@/server/modules/public";

/** Reads the page's banner photo and the published transfer lists before rendering. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.lux.transfers.title, description: t.lux.transfers.intro, alternates: sameInAll(locale, "/premium-transfers") };
}

/**
 * Premium Transfers: vehicle categories, the vehicles in each (photos, video, specifications) and the
 * transfer services, all edited under Content in the dashboard. Only published items in this language show.
 */
export default async function PremiumTransfersPage() {
  const { locale, t } = await getMessages();
  const p = t.lux.transfers;
  const [hero, data, destinations] = await Promise.all([getPageHero("premiumTransfers"), getTransfers(locale), getDestinations(locale)]);
  const { categories, vehicles, services, types } = data;
  const loose = services.filter((x) => !x.type);
  const fleetVideos = [...vehicles.flatMap((v) => videoReels(v.videos, v.id)), ...loose.flatMap((x) => videoReels(x.videos, x.id))];
  const groups = categories.map((c) => ({ ...c, items: vehicles.filter((v) => v.category === c.id) })).filter((c) => c.items.length);
  const h2 = "font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight text-navy-900";
  return (
    <>
      <PageHeader
        hero
        image={hero}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: p.title }]}
        title={p.title}
        intro={p.intro}
      />
      {types.length > 0 && (
        <section aria-labelledby="types" className="container-page pt-14 lg:pt-20">
          <h2 id="types" className={h2}>{p.typesTitle}</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-grey-700">{p.typesIntro}</p>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {types.map((ty) => (
              <li key={ty.id}>
                <Link
                  href={`/${locale}/premium-transfers/${ty.id}`}
                  className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[24px] bg-navy-900 text-white shadow-[0_24px_50px_-30px_rgba(7,28,46,0.8)] outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {ty.photos[0] && (
                    <MediaFrame image={ty.photos[0]} sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw" className="absolute! inset-0 transition-transform duration-700 group-hover:scale-105" />
                  )}
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-950/40 to-transparent" />
                  <span className="relative p-6">
                    <span aria-hidden className="mb-3 block h-px w-10 bg-gold-500" />
                    <span className="block font-display text-2xl leading-tight">{ty.name}</span>
                    {ty.description && <span className="mt-2 line-clamp-2 block text-sm text-white/75">{ty.description}</span>}
                    <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-gold-400">
                      {p.view}
                      <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="fleet" className="container-page py-14 lg:py-20">
        <h2 id="fleet" className={h2}>{p.fleet}</h2>
        {groups.length === 0 && <p className="mt-6 max-w-2xl text-lg text-grey-700">{p.empty}</p>}
        {groups.map((g) => (
          <div key={g.id} className="mt-12">
            <h3 className="font-display text-3xl text-navy-900">{g.name}</h3>
            {g.description && <p className="mt-2 max-w-3xl leading-relaxed text-grey-700">{g.description}</p>}
            <ul className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {g.items.map((v) => (
                <li key={v.id} className="flex flex-col overflow-hidden rounded-2xl border border-grey-200 bg-white shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)]">
                  {v.photos[0] && <MediaFrame image={v.photos[0]} sizes="(min-width:1280px) 33vw, (min-width:768px) 50vw, 100vw" className="aspect-[4/3]" />}
                  {v.photos.length > 1 && (
                    <div className="grid grid-cols-2 gap-1 pt-1">
                      {v.photos.slice(1).map((ph, i) => (
                        <MediaFrame key={i} image={ph} sizes="25vw" className="aspect-[4/3]" />
                      ))}
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <h4 className="font-display text-2xl text-navy-900">{v.name}</h4>
                    <p className="mt-2 flex flex-wrap gap-4 text-sm text-grey-700">
                      {v.passengers != null && (
                        <span className="inline-flex items-center gap-1.5">
                          <Users aria-hidden className="size-4 text-teal-700" />
                          {interpolate(p.passengers, { n: v.passengers })}
                        </span>
                      )}
                      {v.luggage != null && (
                        <span className="inline-flex items-center gap-1.5">
                          <Briefcase aria-hidden className="size-4 text-teal-700" />
                          {interpolate(p.luggage, { n: v.luggage })}
                        </span>
                      )}
                    </p>
                    {v.description && <p className="mt-3 leading-relaxed text-grey-700">{v.description}</p>}
                    {v.features.length > 0 && (
                      <ul aria-label={p.features} className="mt-4 space-y-1.5 text-sm text-grey-800">
                        {v.features.map((f) => (
                          <li key={f} className="flex gap-2">
                            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-700" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {fleetVideos.length > 0 && (
        <section aria-labelledby="fleet-videos" className="container-page pb-14 lg:pb-20">
          <h2 id="fleet-videos" className={h2}>{p.watch}</h2>
          <ReelCarousel reels={fleetVideos} labels={reelLabels(t)} />
        </section>
      )}
      {loose.length > 0 && (
        <section aria-labelledby="services" className="bg-grey-50 py-14 lg:py-20">
          <div className="container-page">
            <h2 id="services" className={h2}>{p.services}</h2>
            <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {loose.map((x) => (
                <TransferCard key={x.id} s={x} t={t} />
              ))}
            </ul>
          </div>
        </section>
      )}
      <TransferRequest t={t} locale={locale} data={data} places={destinations.map((d) => d.name)} sourcePage={`/${locale}/premium-transfers`} />
    </>
  );
}

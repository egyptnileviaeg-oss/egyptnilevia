import type { Metadata } from "next";
import { Briefcase, Check, PlayCircle, Users } from "lucide-react";
import { MediaFrame } from "@/components/public/Media";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { sameInAll } from "@/lib/seo";
import { getPageHero, getTransfers } from "@/server/modules/public";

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
  const [hero, { categories, vehicles, services }] = await Promise.all([getPageHero("premiumTransfers"), getTransfers(locale)]);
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
                    {v.video && (
                      <details className="mt-5">
                        <summary className="inline-flex cursor-pointer items-center gap-2 font-medium text-navy-900">
                          <PlayCircle aria-hidden className="size-5" />
                          {p.video}
                        </summary>
                        <video src={v.video} controls preload="none" className="mt-3 w-full rounded-lg" />
                      </details>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {services.length > 0 && (
        <section aria-labelledby="services" className="bg-grey-50 py-14 lg:py-20">
          <div className="container-page">
            <h2 id="services" className={h2}>{p.services}</h2>
            <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((s) => (
                <li key={s.id} className="overflow-hidden rounded-2xl border border-grey-200 bg-white">
                  {s.image && <MediaFrame image={s.image} sizes="(min-width:1024px) 33vw, 100vw" className="aspect-[16/9]" />}
                  <div className="p-6">
                    <h3 className="font-display text-2xl text-navy-900">{s.name}</h3>
                    {s.description && <p className="mt-2 leading-relaxed text-grey-700">{s.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="bg-navy-950 py-16 text-white lg:py-20">
        <div className="container-page flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-tight">{p.ctaTitle}</h2>
            <p className="mt-3 text-lg text-white/80">{p.ctaBody}</p>
          </div>
          <ButtonLink href={`/${locale}/contact`} variant="light">{p.ctaButton}</ButtonLink>
        </div>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGallery } from "@/components/public/Gallery";
import { galleryLabels } from "@/components/public/gallery-labels";
import { PageHeader } from "@/components/public/PageHeader";
import { TransferCard, TransferRequest } from "@/components/public/TransferBlocks";
import { getMessages } from "@/i18n/dictionary";
import { sameInAll } from "@/lib/seo";
import { getDestinations, getTransfers } from "@/server/modules/public";

/** Reads the transfer type and its transfers before rendering. */
export const instant = false;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { locale, t } = await getMessages();
  const type = (await getTransfers(locale)).types.find((x) => x.id === id);
  if (!type) return { title: t.lux.transfers.title };
  return {
    title: `${type.name} · ${t.lux.transfers.title}`,
    description: type.description || t.lux.transfers.intro,
    alternates: sameInAll(locale, `/premium-transfers/${id}`),
  };
}

/** One transfer type (for example Airport to hotel): photos, video, its transfers and the request form. */
export default async function TransferTypePage({ params }: Props) {
  const { id } = await params;
  const { locale, t } = await getMessages();
  const p = t.lux.transfers;
  const [data, destinations] = await Promise.all([getTransfers(locale), getDestinations(locale)]);
  const type = data.types.find((x) => x.id === id);
  if (!type) notFound();
  const items = data.services.filter((x) => x.type === id);
  const h2 = "font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight text-navy-900";
  return (
    <>
      <PageHeader
        hero
        image={type.photos[0] ?? null}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { href: `/${locale}/premium-transfers`, label: p.title }, { label: type.name }]}
        title={type.name}
        intro={type.description}
      />
      {(type.photos.length > 1 || type.video) && (
        <section className="container-page grid gap-8 pt-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:pt-16">
          {type.photos.length > 0 && (
            <div>
              <h2 className={h2}>{p.photos}</h2>
              <div className="mt-6">
                <ProductGallery images={type.photos} labels={galleryLabels(t)} />
              </div>
            </div>
          )}
          {type.video && (
            <div>
              <h2 className={h2}>{p.watch}</h2>
              <video src={type.video} controls playsInline preload="metadata" className="mt-6 aspect-[9/14] w-full rounded-[22px] bg-black object-cover" />
            </div>
          )}
        </section>
      )}
      <section aria-labelledby="list" className="container-page py-12 lg:py-16">
        <h2 id="list" className={h2}>{p.transfersIn}</h2>
        {items.length === 0 ? (
          <p className="mt-4 max-w-2xl text-grey-700">{p.empty}</p>
        ) : (
          <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((x) => (
              <TransferCard key={x.id} s={x} t={t} />
            ))}
          </ul>
        )}
      </section>
      <TransferRequest
        t={t}
        locale={locale}
        data={data}
        places={destinations.map((d) => d.name)}
        defaultType={type.name}
        sourcePage={`/${locale}/premium-transfers/${id}`}
      />
    </>
  );
}

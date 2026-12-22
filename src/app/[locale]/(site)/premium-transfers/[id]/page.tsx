import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGallery } from "@/components/public/Gallery";
import { galleryLabels } from "@/components/public/gallery-labels";
import { PageHeader } from "@/components/public/PageHeader";
import { ReelCarousel } from "@/components/public/ReelCarousel";
import { reelLabels } from "@/components/public/reel-labels";
import { TransferCard, TransferRequest, videoReels } from "@/components/public/TransferBlocks";
import { TransferInfo } from "@/components/public/TransferInfo";
import { locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { alternates, joinDescription, pageMeta } from "@/lib/seo";
import { getDestinations, getTransferDetails, getTransfers } from "@/server/modules/public";

/** Reads the transfer type and its transfers before rendering. */
export const instant = false;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { locale, t } = await getMessages();
  const type = (await getTransfers(locale)).types.find((x) => x.id === id);
  if (!type) return { title: t.lux.transfers.title };
  const written = await Promise.all(
    locales.map(async (l) => ((await getTransfers(l)).types.some((x) => x.id === id) ? l : null)),
  );
  const meta = pageMeta({
    locale,
    siteName: t.meta.siteName,
    title: `${type.name} · ${t.lux.transfers.title}`,
    description: joinDescription([type.description, t.seo.transfers.description]) ?? t.lux.transfers.intro,
    path: `/premium-transfers/${id}`,
  });
  return {
    ...meta,
    alternates: alternates(locale, (l) => (written.includes(l) ? `/${l}/premium-transfers/${id}` : null)),
  };
}

/** One transfer type (for example Airport to hotel): photos, video, its transfers and the request form. */
export default async function TransferTypePage({ params }: Props) {
  const { id } = await params;
  const { locale, t } = await getMessages();
  const p = t.lux.transfers;
  const [data, destinations, details] = await Promise.all([
    getTransfers(locale),
    getDestinations(locale),
    getTransferDetails(locale, id),
  ]);
  const type = data.types.find((x) => x.id === id);
  if (!type) notFound();
  const items = data.services.filter((x) => x.type === id);
  const videos = [...videoReels(type.videos, type.id), ...items.flatMap((x) => videoReels(x.videos, x.id))];
  const h2 = "font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight text-navy-900";
  return (
    <>
      <PageHeader
        hero
        image={type.photos[0] ?? null}
        crumbs={[
          { href: `/${locale}`, label: t.nav.home },
          { href: `/${locale}/premium-transfers`, label: p.title },
          { label: type.name },
        ]}
        title={type.name}
        intro={type.description}
      />
      {details && <TransferInfo d={details} t={t} locale={locale} />}
      {type.photos.length > 1 && (
        <section aria-labelledby="photos" className="container-page pt-12 lg:pt-16">
          <h2 id="photos" className={h2}>
            {p.photos}
          </h2>
          <div className="mt-6">
            <ProductGallery images={type.photos} labels={galleryLabels(t)} />
          </div>
        </section>
      )}
      {videos.length > 0 && (
        <section aria-labelledby="videos" className="container-page pt-12 lg:pt-16">
          <h2 id="videos" className={h2}>
            {p.watch}
          </h2>
          <ReelCarousel reels={videos} labels={reelLabels(t)} />
        </section>
      )}
      <section aria-labelledby="list" className="container-page py-12 lg:py-16">
        <h2 id="list" className={h2}>
          {p.transfersIn}
        </h2>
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

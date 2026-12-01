import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Clock, MapPin, Star, Users, X } from "lucide-react";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { RichText } from "@/components/content/RichText";
import { ButtonLink } from "@/components/ui/Button";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, siteUrl } from "@/lib/seo";
import { getSession } from "@/server/modules/auth/session";
import { readBookingProduct } from "@/server/modules/booking";
import { getProduct, type ProductDetail } from "@/server/modules/public";
import { listFavoriteIds } from "@/server/modules/public/forms";
import { FaqList, ProductCard, productHref } from "./Cards";
import { durationLabel, money } from "./format";
import { JsonLd } from "./JsonLd";
import { MediaFrame } from "./Media";
import { Breadcrumbs } from "./PageHeader";
import { SaveButton } from "./SaveButton";

type Type = "TOUR" | "EXCURSION";
const section = (type: Type) => (type === "TOUR" ? "tours" : "excursions");

export async function productMetadata(type: Type, slug: string): Promise<Metadata> {
  const { locale } = await getMessages();
  const p = await getProduct(locale, type, slug);
  if (!p) notFound();
  return {
    title: p.seoTitle ?? p.title,
    description: p.seoDescription ?? p.summary ?? undefined,
    alternates: alternates(locale, (l) => (p.slugs[l] ? `/${l}/${section(type)}/${p.slugs[l]}` : null)),
    openGraph: p.images[0] ? { images: [{ url: p.images[0].url, alt: p.images[0].alt }] } : undefined,
  };
}

export async function ProductPage({ locale, t, type, slug }: { locale: Locale; t: Messages; type: Type; slug: string }) {
  const p = await getProduct(locale, type, slug);
  if (!p) notFound();
  const base = `/${locale}`;
  const listLabel = type === "TOUR" ? t.catalog.toursTitle : t.catalog.excursionsTitle;
  const duration = durationLabel(t, p);
  const group =
    p.maxParticipants != null
      ? interpolate(t.product.groupRange, { min: p.minParticipants, max: p.maxParticipants })
      : p.minParticipants > 1
        ? interpolate(t.product.groupMin, { min: p.minParticipants })
        : null;
  const url = siteUrl(`${base}/${section(type)}/${p.slug}`);

  return (
    <article>
      <ProductJsonLd p={p} url={url} t={t} base={base} listLabel={listLabel} section={section(type)} />
      <div className="container-page pt-8">
        <Breadcrumbs
          label={t.site.breadcrumb}
          items={[{ href: base, label: t.nav.home }, { href: `${base}/${section(type)}`, label: listLabel }, { label: p.title }]}
        />
      </div>
      <header className="container-page grid gap-8 pt-6 pb-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end">
        <div>
          {p.categories.length > 0 && <p className="eyebrow text-gold-700">{p.categories.join(" · ")}</p>}
          <h1 className="mt-3 text-display-lg text-balance text-navy-900">{p.title}</h1>
          {p.summary && <p className="mt-4 max-w-2xl text-lg text-grey-700">{p.summary}</p>}
          {p.rating && (
            <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-charcoal-900">
              <Star aria-hidden className="size-4 fill-gold-500 text-gold-500" />
              {interpolate(t.product.ratingSummary, { rating: p.rating.average.toFixed(1), count: p.rating.count })}
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-4 border-s-2 border-gold-500 ps-5 text-sm">
          {p.destination && (
            <Fact icon={<MapPin aria-hidden className="size-4" />} label={t.product.destination}>
              <Link href={`${base}/destinations/${p.destination.slug}`} className="underline-offset-2 hover:underline">
                {p.destination.name}
              </Link>
            </Fact>
          )}
          {duration && <Fact icon={<Clock aria-hidden className="size-4" />} label={t.product.duration}>{duration}</Fact>}
          {group && <Fact icon={<Users aria-hidden className="size-4" />} label={t.product.groupSize}>{group}</Fact>}
          {p.minAge != null && <Fact label={t.product.minAge}>{interpolate(t.product.minAgeValue, { age: p.minAge })}</Fact>}
        </dl>
      </header>

      <div className="container-page">
        <Gallery p={p} t={t} />
      </div>

      <div className="container-page grid gap-12 py-12 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] lg:py-16">
        <div className="space-y-14">
          {Array.isArray((p.description as { content?: unknown[] } | null)?.content) && (
            <section aria-labelledby="overview">
              <h2 id="overview" className="text-display-md text-navy-900">{t.product.overview}</h2>
              <RichText doc={p.description} className="mt-6" />
            </section>
          )}
          {p.itinerary.length > 0 && (
            <section aria-labelledby="itinerary">
              <h2 id="itinerary" className="text-display-md text-navy-900">{t.product.itinerary}</h2>
              <ol className="mt-6 space-y-6 border-s border-grey-200 ps-6">
                {p.itinerary.map((s, i) => (
                  <li key={s.id} className="relative">
                    <span aria-hidden className="absolute -start-[1.92rem] top-1 flex size-3.5 items-center justify-center rounded-full border-2 border-gold-500 bg-white" />
                    <p className="text-xs font-medium tracking-wide text-gold-700 uppercase">
                      {s.day ? interpolate(t.product.day, { day: s.day }) : String(i + 1).padStart(2, "0")}
                      {s.time && <span className="ms-2 tabular-nums">{s.time}</span>}
                    </p>
                    <h3 className="mt-1 font-semibold text-navy-900">{s.title}</h3>
                    {s.text && <p className="mt-1 whitespace-pre-line text-grey-700">{s.text}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {(p.included.length > 0 || p.excluded.length > 0) && (
            <section className="grid gap-8 sm:grid-cols-2">
              {p.included.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl text-navy-900">{t.product.included}</h2>
                  <ul className="mt-4 space-y-2">
                    {p.included.map((x) => (
                      <li key={x} className="flex gap-2 text-grey-700">
                        <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-600" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {p.excluded.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl text-navy-900">{t.product.excluded}</h2>
                  <ul className="mt-4 space-y-2">
                    {p.excluded.map((x) => (
                      <li key={x} className="flex gap-2 text-grey-700">
                        <X aria-hidden className="mt-0.5 size-4 shrink-0 text-grey-500" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
          {[
            { id: "info", title: t.product.importantInfo, doc: p.importantInfo },
            { id: "requirements", title: t.product.requirements, doc: p.requirements },
            { id: "cancellation", title: t.product.cancellation, doc: p.cancellationPolicy },
          ].map((s) =>
            Array.isArray((s.doc as { content?: unknown[] } | null)?.content) ? (
              <section key={s.id} aria-labelledby={s.id}>
                <h2 id={s.id} className="font-display text-2xl text-navy-900">{s.title}</h2>
                <RichText doc={s.doc} className="mt-4 text-base" />
              </section>
            ) : null,
          )}
          {(p.meetingInfo || p.pickupPoints.length > 0) && (
            <section aria-labelledby="meeting">
              <h2 id="meeting" className="font-display text-2xl text-navy-900">{t.product.meeting}</h2>
              {p.meetingInfo && <p className="mt-4 whitespace-pre-line text-grey-700">{p.meetingInfo}</p>}
              {p.pickupPoints.length > 0 && (
                <ul className="mt-4 grid gap-1 text-sm text-grey-700 sm:grid-cols-2">
                  {p.pickupPoints.map((pp) => (
                    <li key={pp.id}>{pp.name}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {p.faqs.length > 0 && (
            <section aria-labelledby="faq">
              <h2 id="faq" className="font-display text-2xl text-navy-900">{t.product.faq}</h2>
              <div className="mt-4"><FaqList items={p.faqs} /></div>
            </section>
          )}
          {p.reviews.length > 0 && (
            <section aria-labelledby="reviews">
              <h2 id="reviews" className="font-display text-2xl text-navy-900">{t.product.reviews}</h2>
              <ul className="mt-6 space-y-6">
                {p.reviews.map((r) => (
                  <li key={r.id} className="border-b border-grey-200 pb-6">
                    <p className="flex items-center gap-0.5" aria-label={interpolate(t.home.ratingOutOf, { rating: r.rating })}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star key={i} aria-hidden className={`size-4 ${i < r.rating ? "fill-gold-500 text-gold-500" : "text-grey-300"}`} />
                      ))}
                    </p>
                    {r.title && <p className="mt-2 font-semibold text-navy-900">{r.title}</p>}
                    <p className="mt-1 whitespace-pre-line text-grey-700">{r.body}</p>
                    <p className="mt-2 text-sm text-grey-500">{r.displayName}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="border border-grey-200 bg-ivory-50 p-6">
            <p className="text-sm text-grey-700">
              {p.fromPrice ? (
                <>
                  {t.site.from}{" "}
                  <bdi className="block font-display text-4xl text-navy-900">{money(p.fromPrice, p.currency, locale)}</bdi>
                  <span className="text-grey-500">{t.site.perPerson}</span>
                </>
              ) : (
                <span className="font-display text-2xl text-navy-900">{t.site.priceOnRequest}</span>
              )}
            </p>
            <Suspense fallback={<EnquireBlock t={t} href={`${base}/contact?product=${encodeURIComponent(p.code)}`} />}>
              <BookingCta locale={locale} t={t} slug={p.slug} code={p.code} />
            </Suspense>
            <Suspense fallback={null}>
              <SaveState locale={locale} t={t} productId={p.id} returnTo={`${base}/${section(type)}/${p.slug}`} />
            </Suspense>
          </div>
        </aside>
      </div>

      {p.related.length > 0 && (
        <section className="bg-ivory-50 py-16">
          <div className="container-page">
            <h2 className="text-display-md text-navy-900">{t.product.related}</h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {p.related.map((r) => (
                <li key={r.id}><ProductCard p={r} locale={locale} t={t} /></li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  );
}

/** Online booking when the product can be booked now (live check), otherwise an enquiry. */
async function BookingCta({ locale, t, slug, code }: { locale: Locale; t: Messages; slug: string; code: string }) {
  await connection();
  const b = await readBookingProduct(locale, slug);
  const enquire = `/${locale}/contact?product=${encodeURIComponent(code)}`;
  if (!b?.bookable) return <EnquireBlock t={t} href={enquire} />;
  return (
    <>
      <p className="mt-6 text-sm text-grey-700">{b.bookingMode === "INSTANT" ? t.booking.ctaInstant : t.booking.ctaRequest}</p>
      <ButtonLink href={`/${locale}/book/${b.slug}`} className="mt-5 w-full">
        {b.bookingMode === "INSTANT" ? t.booking.bookNow : t.booking.requestToBook}
      </ButtonLink>
      <Link href={enquire} className="mt-4 block text-center text-sm text-navy-900 underline underline-offset-2">
        {t.product.enquireTitle}
      </Link>
    </>
  );
}

function EnquireBlock({ t, href }: { t: Messages; href: string }) {
  return (
    <>
      <h2 className="mt-6 font-semibold text-navy-900">{t.product.enquireTitle}</h2>
      <p className="mt-2 text-sm text-grey-700">{t.product.enquireBody}</p>
      <ButtonLink href={href} className="mt-5 w-full">
        {t.product.enquireButton}
      </ButtonLink>
    </>
  );
}

function Fact({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-grey-500">{icon}{label}</dt>
      <dd className="mt-1 font-medium text-navy-900">{children}</dd>
    </div>
  );
}

function Gallery({ p, t }: { p: ProductDetail; t: Messages }) {
  const [first, ...rest] = p.images;
  return (
    <div className="grid gap-2 md:grid-cols-[2fr_1fr]" aria-label={t.product.photos}>
      <MediaFrame image={first ?? null} sizes="(min-width: 768px) 66vw, 100vw" priority className="aspect-[16/10]" label={t.site.noImage} />
      {rest.length > 0 && (
        <div className="hidden grid-rows-2 gap-2 md:grid">
          {rest.slice(0, 2).map((img) => (
            <MediaFrame key={img.url} image={img} sizes="33vw" className="h-full" />
          ))}
        </div>
      )}
    </div>
  );
}

async function SaveState({ locale, t, productId, returnTo }: { locale: Locale; t: Messages; productId: string; returnTo: string }) {
  const session = await getSession();
  if (!session || session.user.kind !== "CUSTOMER") {
    return (
      <Link href={`/${locale}/login?next=${encodeURIComponent(returnTo)}`} className="mt-4 block text-center text-sm text-blue-600 underline">
        {t.product.signInToSave}
      </Link>
    );
  }
  const saved = (await listFavoriteIds(session.user.id)).includes(productId);
  return <SaveButton productId={productId} initial={saved} locale={locale} labels={{ save: t.product.save, saved: t.product.saved }} />;
}

function ProductJsonLd({ p, url, t, base, listLabel, section }: { p: ProductDetail; url: string; t: Messages; base: string; listLabel: string; section: string }) {
  const trip: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: p.title,
    description: p.summary ?? undefined,
    url,
    ...(p.images[0] ? { image: p.images.map((i) => i.url) } : {}),
    provider: { "@type": "TravelAgency", name: "Egypt Nilevia", url: siteUrl(base) },
    ...(p.itinerary.length > 0
      ? { itinerary: { "@type": "ItemList", itemListElement: p.itinerary.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title })) } }
      : {}),
    ...(p.fromPrice ? { offers: { "@type": "Offer", price: p.fromPrice, priceCurrency: p.currency, url } } : {}),
    ...(p.rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating.average.toFixed(1), reviewCount: p.rating.count } } : {}),
  };
  return (
    <>
      <JsonLd data={trip} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: t.nav.home, item: siteUrl(base) },
            { "@type": "ListItem", position: 2, name: listLabel, item: siteUrl(`${base}/${section}`) },
            { "@type": "ListItem", position: 3, name: p.title },
          ],
        }}
      />
    </>
  );
}

export { productHref };

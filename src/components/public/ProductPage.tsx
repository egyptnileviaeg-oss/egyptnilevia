import type { Metadata } from "next";
import { GroupBands } from "./booking/GroupBands";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, Check, ChevronRight, Clock, Headset, MapPin, MessageCircle, ShieldCheck, Star, Users, X } from "lucide-react";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { RichText } from "@/components/content/RichText";
import { ButtonLink } from "@/components/ui/Button";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, joinDescription, siteUrl, socialMeta, withPlace } from "@/lib/seo";
import { localeInfo } from "@/i18n/config";
import { withSeoOverride } from "@/server/modules/seo/settings";
import { getSession } from "@/server/modules/auth/session";
import { readBookingProduct } from "@/server/modules/booking";
import { getProduct, getCruiseDetails, type ProductDetail } from "@/server/modules/public";
import { listFavoriteIds } from "@/server/modules/public/forms";
import { FaqList, ProductGrid, productHref } from "./Cards";
import { ProductGallery } from "./Gallery";
import { galleryLabels } from "./gallery-labels";
import { durationLabel, money, standardCancellationTerms } from "./format";
import { CruiseDetailsBlock, CruisePriceBox, CruiseRequest } from "./CruiseBlocks";
import { JsonLd } from "./JsonLd";
import { ReelCarousel } from "./ReelCarousel";
import { reelLabels } from "./reel-labels";
import { SaveButton } from "./SaveButton";

type Type = "TOUR" | "EXCURSION";
const section = (type: Type) => (type === "TOUR" ? "tours" : "excursions");

export async function productMetadata(type: Type, slug: string): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const p = await getProduct(locale, type, slug);
  if (!p) notFound();
  // Search texts that only repeat the title and summary count as not written: they are completed from the
  // product's own facts (place, duration, price), so every activity gets its own full snippet (D-076).
  const written = (v: string | null, same: string | null) => (v && v.trim() !== same?.trim() ? v : null);
  const cruise = await getCruiseDetails(locale, p.code);
  const price = cruise?.fromPrice != null ? String(cruise.fromPrice) : p.fromPrice;
  const duration = durationLabel(t, p);
  const title = written(p.seoTitle, p.title) ?? withPlace(p.title, p.destination?.name);
  const search = written(p.seoDescription, p.summary);
  // Similar trips can share a short text, so the name goes first when there is room for it.
  const lead = search ?? p.summary;
  const description =
    search && search.length >= 70
      ? search
      : joinDescription([
          lead && lead.length < 90 ? p.title : null,
          lead ?? p.title,
          duration && interpolate(t.seo.duration, { duration }),
          price && interpolate(t.seo.fromPrice, { price: money(price, p.currency, locale) }),
          price && !cruise ? t.seo.bookOnline : t.seo.askQuote,
        ]);
  const meta: Metadata = {
    title,
    description,
    alternates: alternates(locale, (l) => (p.slugs[l] ? `/${l}/${section(type)}/${p.slugs[l]}` : null)),
    ...socialMeta({ title, description, url: `/${locale}/${section(type)}/${p.slug}`, image: p.images[0], siteName: t.meta.siteName, locale: localeInfo[locale].hreflang }),
  };
  return withSeoOverride(meta, "product", p.id, locale);
}

export async function ProductPage({ locale, t, type, slug }: { locale: Locale; t: Messages; type: Type; slug: string }) {
  const p = await getProduct(locale, type, slug);
  if (!p) notFound();
  const cruise = await getCruiseDetails(locale, p.code);
  const base = `/${locale}`;
  // Cruises are listed on their own page, not under Tours.
  const list = cruise ? { label: t.lux.nav.cruises, path: "nile-cruises" } : { label: type === "TOUR" ? t.catalog.toursTitle : t.catalog.excursionsTitle, path: section(type) };
  const duration = durationLabel(t, p);
  const group =
    p.maxParticipants != null
      ? interpolate(t.product.groupRange, { min: p.minParticipants, max: p.maxParticipants })
      : p.minParticipants > 1
        ? interpolate(t.product.groupMin, { min: p.minParticipants })
        : null;
  const url = siteUrl(`${base}/${section(type)}/${p.slug}`);

  const hasDoc = (d: unknown) => Array.isArray((d as { content?: unknown[] } | null)?.content);
  const ownTerms = ((p.cancellationPolicy as { content?: unknown[] } | null)?.content?.length ?? 0) > 0;
  const tabs = [
    hasDoc(p.description) && { id: "overview", label: t.product.overview },
    p.itinerary.length > 0 && { id: "itinerary", label: t.product.itinerary },
    p.included.length > 0 && { id: "included", label: t.product.included },
    p.excluded.length > 0 && { id: "excluded", label: t.product.excluded },
    cruise && Object.keys(cruise.prices).length > 0 && { id: "prices", label: t.lux.cruise.pricesTitle },
    hasDoc(p.importantInfo) && { id: "info", label: t.product.importantInfo },
    { id: "cancellation", label: t.product.cancellation },
    p.faqs.length > 0 && { id: "faq", label: t.product.faq },
    p.reviews.length > 0 && { id: "reviews", label: t.product.reviews },
  ].filter((x): x is { id: string; label: string } => !!x);
  const h2 = "font-display text-[2rem] leading-tight text-navy-900";
  const card = "scroll-mt-40 rounded-2xl border border-grey-200 bg-white p-6 sm:p-8";

  return (
    <article className="bg-grey-50">
      <ProductJsonLd p={p} url={url} t={t} base={base} list={list} price={cruise?.fromPrice != null ? String(cruise.fromPrice) : p.fromPrice} />
      <div className="container-page pt-8 lg:pt-10">
        <nav aria-label={t.site.breadcrumb}>
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-grey-600">
            <li>
              <Link href={base} className="hover:text-navy-900 hover:underline">{t.nav.home}</Link>
            </li>
            <li aria-hidden><ChevronRight className="size-3.5 rtl:rotate-180" /></li>
            <li>
              <Link href={`${base}/${list.path}`} className="hover:text-navy-900 hover:underline">{list.label}</Link>
            </li>
            {p.destination && (
              <>
                <li aria-hidden><ChevronRight className="size-3.5 rtl:rotate-180" /></li>
                <li>
                  <Link href={`${base}/destinations/${p.destination.slug}`} className="hover:text-navy-900 hover:underline">{p.destination.name}</Link>
                </li>
              </>
            )}
            <li aria-hidden><ChevronRight className="size-3.5 rtl:rotate-180" /></li>
            <li aria-current="page" className="font-medium text-navy-900">{p.title}</li>
          </ol>
        </nav>
        <h1 className="mt-5 max-w-4xl text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.1] font-semibold text-balance text-navy-900">{p.title}</h1>
        {p.summary && <p className="mt-4 max-w-3xl text-lg leading-relaxed text-grey-700">{p.summary}</p>}
      </div>

      <section aria-labelledby="photos-h" className="container-page pt-8">
        <h2 id="photos-h" className="sr-only">{t.product.photos}</h2>
        <ProductGallery images={p.images} labels={galleryLabels(t)} />
      </section>

      <div className="container-page pt-6">
        <dl className="flex flex-wrap gap-3">
          {p.destination && (
            <Fact icon={<MapPin aria-hidden className="size-5" />} label={t.product.destination}>
              <Link href={`${base}/destinations/${p.destination.slug}`} className="underline-offset-2 hover:underline">
                {p.destination.name}
              </Link>
            </Fact>
          )}
          {duration && <Fact icon={<Clock aria-hidden className="size-5" />} label={t.product.duration}>{duration}</Fact>}
          {group && <Fact icon={<Users aria-hidden className="size-5" />} label={t.product.groupSize}>{group}</Fact>}
          {p.minAge != null && <Fact icon={<ShieldCheck aria-hidden className="size-5" />} label={t.product.minAge}>{interpolate(t.product.minAgeValue, { age: p.minAge })}</Fact>}
          {p.rating && (
            <Fact icon={<Star aria-hidden className="size-5 fill-gold-500 text-gold-500" />} label={t.product.reviews}>
              {interpolate(t.product.ratingSummary, { rating: p.rating.average.toFixed(1), count: p.rating.count })}
            </Fact>
          )}
        </dl>
      </div>

      {p.videos.length > 0 && (
        <section aria-labelledby="videos-h" className="container-page pt-10">
          <h2 id="videos-h" className="text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-semibold text-navy-900">{t.product.videos}</h2>
          <ReelCarousel
            reels={p.videos.map((v) => ({ id: v.url, title: "", poster: null, video: v.url, embed: null, socialUrl: null }))}
            labels={reelLabels(t)}
          />
        </section>
      )}

      {tabs.length > 1 && (
        <nav aria-label={t.product.onThisPage} className="sticky top-18 z-20 lg:top-20 mt-8 border-y border-grey-200 bg-white/95 backdrop-blur">
          <ul className="container-page flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {tabs.map((x) => (
              <li key={x.id} className="shrink-0">
                <a href={`#${x.id}`} className="block border-b-2 border-transparent px-4 py-4 text-sm font-medium text-grey-700 hover:border-gold-500 hover:text-navy-900">
                  {x.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12 lg:py-14">
        <div className="space-y-6">
          {cruise && <CruiseDetailsBlock d={cruise} t={t} locale={locale} part="facts" />}
          {hasDoc(p.description) && (
            <section id="overview" aria-labelledby="overview-h" className={card}>
              <h2 id="overview-h" className={h2}>{t.product.overview}</h2>
              <RichText doc={p.description} className="mt-5" />
            </section>
          )}
          {p.itinerary.length > 0 && (
            <section id="itinerary" aria-labelledby="itinerary-h" className={card}>
              <h2 id="itinerary-h" className={h2}>{t.product.itinerary}</h2>
              <ol className="relative mt-8 space-y-8 before:absolute before:start-[0.95rem] before:top-2 before:bottom-2 before:w-px before:bg-grey-300">
                {p.itinerary.map((s, i) => (
                  <li key={s.id} className="relative ps-12">
                    <span aria-hidden className="absolute start-0 top-0 flex size-8 items-center justify-center rounded-full border border-gold-500 bg-white font-display text-sm text-navy-900">
                      {s.day ?? i + 1}
                    </span>
                    <p className="text-xs font-semibold tracking-[0.14em] text-teal-700 uppercase rtl:tracking-normal">
                      {s.day ? interpolate(t.product.day, { day: s.day }) : String(i + 1).padStart(2, "0")}
                      {s.time && <span className="ms-2 tabular-nums">{s.time}</span>}
                    </p>
                    <h3 className="mt-1 font-display text-xl text-navy-900">{s.title}</h3>
                    {s.text && <p className="mt-2 leading-relaxed whitespace-pre-line text-grey-700">{s.text}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {(p.included.length > 0 || p.excluded.length > 0) && (
            <div className="grid gap-6 sm:grid-cols-2">
              {p.included.length > 0 && (
                <section id="included" aria-labelledby="included-h" className={card}>
                  <h2 id="included-h" className="font-display text-2xl text-navy-900">{t.product.included}</h2>
                  <ul className="mt-5 space-y-3">
                    {p.included.map((x) => (
                      <li key={x} className="flex gap-3 text-grey-700">
                        <Check aria-hidden className="mt-0.5 size-5 shrink-0 rounded-full bg-success-50 p-0.5 text-success-600" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {p.excluded.length > 0 && (
                <section id="excluded" aria-labelledby="excluded-h" className={card}>
                  <h2 id="excluded-h" className="font-display text-2xl text-navy-900">{t.product.excluded}</h2>
                  <ul className="mt-5 space-y-3">
                    {p.excluded.map((x) => (
                      <li key={x} className="flex gap-3 text-grey-700">
                        <X aria-hidden className="mt-0.5 size-5 shrink-0 rounded-full bg-grey-100 p-0.5 text-grey-600" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
          {cruise && <CruiseDetailsBlock d={cruise} t={t} locale={locale} part="prices" />}
          {[
            { id: "info", title: t.product.importantInfo, doc: p.importantInfo },
            { id: "requirements", title: t.product.requirements, doc: p.requirements },
          ].map((s) =>
            hasDoc(s.doc) ? (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className={card}>
                <h2 id={`${s.id}-h`} className="font-display text-2xl text-navy-900">{s.title}</h2>
                <RichText doc={s.doc} className="mt-4 text-base" />
              </section>
            ) : null,
          )}
          {(p.meetingInfo || p.pickupPoints.length > 0) && (
            <section id="meeting" aria-labelledby="meeting-h" className={card}>
              <h2 id="meeting-h" className="font-display text-2xl text-navy-900">{t.product.meeting}</h2>
              {p.meetingInfo && <p className="mt-4 whitespace-pre-line text-grey-700">{p.meetingInfo}</p>}
              {p.pickupPoints.length > 0 && (
                <ul className="mt-4 grid gap-2 text-sm text-grey-700 sm:grid-cols-2">
                  {p.pickupPoints.map((pp) => (
                    <li key={pp.id} className="flex items-center gap-2">
                      <MapPin aria-hidden className="size-4 shrink-0 text-teal-600" />
                      {pp.name}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <section id="cancellation" aria-labelledby="cancellation-h" className={card}>
            <h2 id="cancellation-h" className="font-display text-2xl text-navy-900">{t.product.cancellation}</h2>
            {ownTerms ? (
              <RichText doc={p.cancellationPolicy} className="mt-4 text-base" />
            ) : (
              <ul className="mt-4 list-disc space-y-2 ps-6 text-grey-700">
                {standardCancellationTerms(t, p.durationDays).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            <Link
              href={`${base}/legal/refunds-and-cancellation`}
              className="mt-4 inline-block text-sm font-medium text-navy-900 underline underline-offset-2"
            >
              {t.product.cancelTerms.full}
            </Link>
          </section>
          {p.faqs.length > 0 && (
            <section id="faq" aria-labelledby="faq-h" className={card}>
              <h2 id="faq-h" className={h2}>{t.product.faq}</h2>
              <div className="mt-4"><FaqList items={p.faqs} /></div>
            </section>
          )}
          {p.reviews.length > 0 && (
            <section id="reviews" aria-labelledby="reviews-h" className={card}>
              <h2 id="reviews-h" className={h2}>{t.product.reviews}</h2>
              <ul className="mt-6 space-y-6">
                {p.reviews.map((r) => (
                  <li key={r.id} className="border-b border-grey-200 pb-6 last:border-0 last:pb-0">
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

        <aside id="book" className="scroll-mt-24 lg:sticky lg:top-36 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-grey-200 bg-white shadow-[0_24px_60px_-36px_rgba(7,28,46,0.55)]">
            <div className="bg-navy-950 px-6 py-5 text-white">
              {cruise?.fromPrice != null ? (
                <p className="text-sm text-white/75">
                  {t.site.from}{" "}
                  <bdi className="block font-display text-[2.6rem] leading-none text-white tabular-nums">{money(String(cruise.fromPrice), "USD", locale)}</bdi>
                  <span className="mt-1 block">{t.site.perPerson}</span>
                </p>
              ) : p.fromPrice ? (
                <p className="text-sm text-white/75">
                  {t.site.from}{" "}
                  <bdi className="block font-display text-[2.6rem] leading-none text-white tabular-nums">{money(p.fromPrice, p.currency, locale)}</bdi>
                  <span className="mt-1 block">{t.site.perPerson}</span>
                </p>
              ) : (
                <p className="font-display text-3xl">{t.site.priceOnRequest}</p>
              )}
            </div>
            <div className="p-6">
              {cruise ? (
                <CruisePriceBox d={cruise} t={t} />
              ) : (
                <Suspense fallback={<EnquireBlock t={t} href={`${base}/contact?product=${encodeURIComponent(p.code)}`} />}>
                  <BookingCta locale={locale} t={t} slug={p.slug} code={p.code} />
                </Suspense>
              )}
              <Suspense fallback={null}>
                <SaveState locale={locale} t={t} productId={p.id} returnTo={`${base}/${section(type)}/${p.slug}`} />
              </Suspense>
              <ul className="mt-6 space-y-2.5 border-t border-grey-200 pt-5 text-sm text-grey-700">
                {[
                  [ShieldCheck, t.product.trustSecure],
                  [Headset, t.product.trustLocal],
                  [MessageCircle, t.product.trustReply],
                ].map(([Icon, text]) => {
                  const I = Icon as typeof ShieldCheck;
                  return (
                    <li key={text as string} className="flex items-center gap-2.5">
                      <I aria-hidden className="size-4 shrink-0 text-teal-600" />
                      {text as string}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </aside>
        {/* Phones: the booking box sits below long content, so a floating button jumps to it. */}
        <a
          href={cruise ? "#cruise-request" : "#book"}
          className="fixed end-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full bg-gold-500 px-5 py-3 text-sm font-semibold text-navy-950 shadow-[0_12px_30px_-10px_rgba(7,27,48,0.6)] outline-none focus-visible:ring-2 focus-visible:ring-navy-900 lg:hidden"
        >
          <CalendarCheck aria-hidden className="size-4" />
          {cruise ? t.lux.cruise.reqButton : t.booking.bookNow}
        </a>
      </div>
      {cruise && <CruiseRequest t={t} locale={locale} d={cruise} cruise={p.title} code={p.code} sourcePage={url} />}

      {p.related.length > 0 && (
        <section className="border-t border-grey-200 bg-white py-16 lg:py-20">
          <div className="container-page">
            <h2 className="font-display text-[clamp(2rem,3.4vw,2.75rem)] text-navy-900">{t.product.related}</h2>
            <div className="mt-8">
              <ProductGrid items={p.related} locale={locale} t={t} />
            </div>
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
  // No prices (mostly multi-day tours): a quote request page with date and travellers, no payment (D-072).
  if (b && !b.bookable) return <QuoteBlock t={t} href={`/${locale}/request/${b.slug}`} enquire={enquire} />;
  if (!b) return <EnquireBlock t={t} href={enquire} />;
  return (
    <>
      <GroupBands bands={b.groupBands} currency={b.currency} locale={locale} t={t.booking} />
      <p className="mt-6 text-sm text-grey-700">{b.bookingMode === "INSTANT" ? t.booking.ctaInstant : t.booking.ctaRequest}</p>
      <ButtonLink href={`/${locale}/book/${b.slug}`} rel="nofollow" className="mt-5 w-full">
        {b.bookingMode === "INSTANT" ? t.booking.bookNow : t.booking.requestToBook}
      </ButtonLink>
      <Link href={enquire} rel="nofollow" className="mt-4 block text-center text-sm text-navy-900 underline underline-offset-2">
        {t.product.enquireTitle}
      </Link>
    </>
  );
}

function QuoteBlock({ t, href, enquire }: { t: Messages; href: string; enquire: string }) {
  return (
    <>
      <p className="mt-6 text-sm text-grey-700">{t.booking.quoteIntro}</p>
      <ButtonLink href={href} rel="nofollow" className="mt-5 w-full">
        {t.booking.quoteButton}
      </ButtonLink>
      <Link href={enquire} rel="nofollow" className="mt-4 block text-center text-sm text-navy-900 underline underline-offset-2">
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
      <ButtonLink href={href} rel="nofollow" className="mt-5 w-full">
        {t.product.enquireButton}
      </ButtonLink>
    </>
  );
}

function Fact({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return (
    // A list group may only hold dt and dd, so the icon sits inside the dt and is placed beside the text.
    <div className={`relative flex min-w-[46%] flex-1 flex-col justify-center rounded-2xl border border-grey-200 bg-white py-4 pe-4 sm:min-w-[30%] sm:pe-5 lg:min-w-0 ${icon ? "min-h-[4.625rem] ps-[4.25rem] sm:ps-[4.5rem]" : "ps-4 sm:ps-5"}`}>
      <dt className="text-xs tracking-wide text-grey-600 uppercase rtl:tracking-normal">
        {icon && <span className="absolute start-4 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-navy-950 text-gold-400 sm:start-5">{icon}</span>}
        {label}
      </dt>
      <dd className="mt-0.5 font-semibold text-navy-900">{children}</dd>
    </div>
  );
}

async function SaveState({ locale, t, productId, returnTo }: { locale: Locale; t: Messages; productId: string; returnTo: string }) {
  const session = await getSession();
  if (!session || session.user.kind !== "CUSTOMER") {
    return (
      <Link href={`/${locale}/login?next=${encodeURIComponent(returnTo)}`} rel="nofollow" className="mt-4 block text-center text-sm text-blue-600 underline">
        {t.product.signInToSave}
      </Link>
    );
  }
  const saved = (await listFavoriteIds(session.user.id)).includes(productId);
  return <SaveButton productId={productId} initial={saved} locale={locale} labels={{ save: t.product.save, saved: t.product.saved }} />;
}

function ProductJsonLd({ p, url, t, base, list, price }: { p: ProductDetail; url: string; t: Messages; base: string; list: { label: string; path: string }; price: string | null }) {
  // A priced product is also a Product with an Offer, so it can show a price snippet (D-071). The rating comes only
  // from published customer reviews; nothing is marked up that the page does not show.
  const priced = !!price;
  const trip: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": priced ? ["Product", "TouristTrip"] : "TouristTrip",
    "@id": `${url}#product`,
    name: p.title,
    description: p.summary ?? p.seoDescription ?? undefined,
    ...(priced ? { sku: p.code, brand: { "@type": "Brand", name: "Egypt Nilevia" } } : {}),
    url,
    ...(p.images[0] ? { image: p.images.map((i) => siteUrl(i.url)) } : {}),
    provider: { "@type": "TravelAgency", "@id": siteUrl("/#organization"), name: "Egypt Nilevia", url: siteUrl(base) },
    ...(p.itinerary.length > 0
      ? { itinerary: { "@type": "ItemList", itemListElement: p.itinerary.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title })) } }
      : {}),
    ...(price ? { offers: { "@type": "Offer", price, priceCurrency: p.currency, url, availability: "https://schema.org/InStock" } } : {}),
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
            { "@type": "ListItem", position: 2, name: list.label, item: siteUrl(`${base}/${list.path}`) },
            ...(p.destination
              ? [{ "@type": "ListItem", position: 3, name: p.destination.name, item: siteUrl(`${base}/destinations/${p.destination.slug}`) }]
              : []),
            { "@type": "ListItem", position: p.destination ? 4 : 3, name: p.title },
          ],
        }}
      />
      {p.faqs.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: p.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
          }}
        />
      )}
    </>
  );
}

export { productHref };

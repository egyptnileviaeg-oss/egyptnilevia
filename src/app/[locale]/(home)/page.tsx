import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Mail, MapPin, Star } from "lucide-react";
import { Suspense } from "react";
import { ArticleCard, productHref } from "@/components/public/Cards";
import { JsonLd } from "@/components/public/JsonLd";
import { HeroVideo } from "@/components/public/HeroVideo";
import { NewsletterForm } from "@/components/public/forms/NewsletterForm";
import { HomeMotion } from "@/components/public/HomeMotion";
import { HomeSearch } from "@/components/public/HomeSearch";
import { countLabel, durationLabel, money } from "@/components/public/format";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll, siteUrl } from "@/lib/seo";
import {
  getArticleCards,
  getArticleCategories,
  getCategories,
  getCompany,
  getDestinations,
  getGuideCards,
  getHomepageSections,
  getLatestReviews,
  getProductCards,
  getReels,
  getTestimonials,
  type DestinationCard as DestinationData,
  type HomepageSectionView,
  type ProductCard as ProductCardData,
} from "@/server/modules/public";
import { MediaFrame } from "@/components/public/Media";
import { getHeroMedia } from "@/server/modules/public/hero";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: { absolute: `${t.meta.siteName} — ${t.home.heroTitle}` },
    description: t.meta.description,
    alternates: { ...sameInAll(locale, ""), canonical: `/${locale}` },
  };
}

/**
 * Homepage: every section is a `HomepageSection` record (order, visibility and copy are edited in the
 * dashboard). Sections that depend on content, such as featured tours or reviews, are hidden while empty.
 */
export default async function HomePage() {
  const { locale, t } = await getMessages();
  return (
    <Suspense fallback={<HeroShell t={t} locale={locale} />}>
      <Sections locale={locale} t={t} />
    </Suspense>
  );
}

async function Sections({ locale, t }: { locale: Locale; t: Messages }) {
  const sections = await getHomepageSections(locale);
  const company = await getCompany(locale);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TravelAgency",
          name: "Egypt Nilevia",
          url: siteUrl(`/${locale}`),
          logo: siteUrl("/brand/logo-full-color.png"),
          ...(company.email ? { email: company.email } : {}),
          ...(company.phone ? { telephone: company.phone } : {}),
          ...(company.social.length ? { sameAs: company.social.map((s) => s.url) } : {}),
        }}
      />
      {sections.length === 0 && <HeroShell t={t} locale={locale} />}
      {sections.map((s) => (
        <Section key={s.id} s={s} locale={locale} t={t} />
      ))}
    </>
  );
}

async function Section({ s, locale, t }: { s: HomepageSectionView; locale: Locale; t: Messages }) {
  const c = s.copy;
  const base = `/${locale}`;
  const limit = (d: number) => Number(s.settings.limit ?? d);
  switch (s.type) {
    case "hero": {
      const [media, destinations, categories] = await Promise.all([
        getHeroMedia(s.settings, locale),
        getDestinations(locale),
        getCategories(locale),
      ]);
      const overlay = Math.min(90, Math.max(0, Number(s.settings.overlay ?? 45))) / 100;
      return (
        <>
          <HomeMotion />
          <HeroFrame
            media={
              <HeroVideo
                poster={media.poster}
                mobile={media.mobile}
                video={media.video}
                mode={s.settings.mediaType === "image" ? "image" : "video"}
                position={typeof s.settings.position === "string" ? s.settings.position : null}
              />
            }
            overlay={overlay}
            eyebrow={c.eyebrow}
            title={c.title}
            body={c.body}
            primary={c.primaryLabel ? { href: `${base}${c.primaryHref ?? "/tours"}`, label: c.primaryLabel } : null}
            secondary={
              c.secondaryLabel ? { href: `${base}${c.secondaryHref ?? "/tailor-made-tours"}`, label: c.secondaryLabel } : null
            }
          />
          <div className="relative z-10 bg-white">
            <div className="container-page -translate-y-1/2 max-lg:translate-y-0 max-lg:pt-6">
              <HomeSearch
                locale={locale}
                destinations={destinations.map((d) => ({ key: d.key, name: d.name }))}
                categories={categories.map((x) => ({ key: x.key, name: x.name }))}
                labels={{
                  form: t.home.searchLabel,
                  type: t.home.tripType,
                  tours: t.nav.tours,
                  excursions: t.nav.excursions,
                  destination: t.catalog.destination,
                  anyDestination: t.catalog.anyDestination,
                  category: t.catalog.category,
                  anyCategory: t.catalog.anyCategory,
                  duration: t.catalog.duration,
                  anyDuration: t.catalog.anyDuration,
                  halfDay: t.catalog.halfDay,
                  fullDay: t.catalog.fullDay,
                  multiDay: t.catalog.multiDay,
                  search: t.home.searchButton,
                }}
              />
            </div>
          </div>
        </>
      );
    }
    case "intro": {
      const image = (await getHeroMedia({ posterAssetId: s.settings.posterAssetId }, locale)).poster;
      return (
        <section className="bg-white pt-10 pb-16 lg:pt-2 lg:pb-24">
          <div data-reveal className="container-page flex flex-col items-center text-center">
            {c.eyebrow && <Eyebrow center>{c.eyebrow}</Eyebrow>}
            <h2 className="mt-5 max-w-3xl font-display text-[clamp(2.4rem,4.4vw,3.75rem)] leading-[1.05] font-normal text-balance text-navy-900">
              {c.title}
            </h2>
            {c.body && (
              <p className="mt-6 max-w-2xl text-[1.05rem] leading-relaxed whitespace-pre-line text-grey-600">{c.body}</p>
            )}
            <span aria-hidden className="mt-8 h-px w-14 bg-gold-500" />
          </div>
          {image && (
            <div className="container-page mt-14">
              <MediaFrame
                image={{ url: image.url, alt: image.alt, width: null, height: null, position: null }}
                sizes="100vw"
                className="aspect-[21/8] rounded-2xl"
              />
            </div>
          )}
        </section>
      );
    }
    case "featured_tours":
    case "featured_excursions": {
      const type = s.type === "featured_tours" ? "TOUR" : "EXCURSION";
      const cards = (await getProductCards(locale))
        .filter((p) => p.type === type)
        .sort(
          (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999),
        )
        .slice(0, limit(type === "TOUR" ? 4 : 3));
      if (cards.length === 0) return null;
      const href = `${base}/${type === "TOUR" ? "tours" : "excursions"}`;
      return (
        <section className={type === "TOUR" ? "bg-white py-16 lg:py-20" : "bg-grey-50 py-16 lg:py-20"}>
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} link={c.linkLabel ? { href, label: c.linkLabel } : undefined} />
            <ul
              className={`mt-10 grid gap-6 sm:grid-cols-2 ${cards.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
            >
              {cards.map((p) => (
                <li key={p.id} data-reveal>
                  {type === "TOUR" ? <JourneyCard p={p} locale={locale} t={t} /> : <ExcursionCard p={p} locale={locale} t={t} />}
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "destinations": {
      const keys = Array.isArray(s.settings.keys) ? (s.settings.keys as string[]) : [];
      const all = await getDestinations(locale);
      // Every published destination is eligible: a chosen list only sets the order and selection.
      const list = (keys.length ? keys.map((k) => all.find((d) => d.key === k)).filter((d) => !!d) : all).slice(
        0,
        limit(8),
      );
      if (list.length === 0) return null;
      const feature = list.length >= 5;
      return (
        <section className="bg-white py-16 lg:py-20">
          <div className="container-page">
            <SectionHeading
              title={c.title}
              intro={c.intro}
              link={{ href: `${base}/destinations`, label: c.linkLabel || t.lux.home.viewDestinations }}
            />
            <ul
              className={`mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 ${feature ? "lg:auto-rows-[15rem]" : "lg:auto-rows-[20rem]"} auto-rows-[16rem]`}
            >
              {list.map((d, i) => (
                <li key={d.id} data-reveal className={feature && i === 0 ? "sm:col-span-2 lg:row-span-2" : ""}>
                  <PlaceCard d={d} locale={locale} t={t} large={feature && i === 0} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "travel_guide": {
      const guides = (await getGuideCards(locale)).slice(0, limit(4));
      const photos = guides.map((g) => g.image).filter((x) => !!x);
      return (
        <section className="bg-white py-10 lg:py-14">
          <div className="container-page">
            <div
              data-reveal
              className="relative isolate grid overflow-hidden rounded-3xl bg-navy-950 text-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
            >
              <span aria-hidden className="absolute -start-24 -top-24 -z-10 size-80 rounded-full bg-teal-600/20 blur-3xl" />
              <div className="flex flex-col justify-center p-8 sm:p-12 lg:p-14">
                {c.eyebrow && <Eyebrow light>{c.eyebrow}</Eyebrow>}
                <h2 className="mt-5 font-display text-[clamp(2.1rem,3.6vw,3.2rem)] leading-[1.06] text-balance">{c.title}</h2>
                {c.body && <p className="mt-5 max-w-lg leading-relaxed text-white/75">{c.body}</p>}
                <Link href={`${base}/travel-guide`} className={`${goldBtn} mt-9 self-start`}>
                  {c.linkLabel || t.lux.home.guideLink}
                  <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
                </Link>
                {guides.length > 0 && (
                  <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
                    {guides.map((g) => (
                      <li key={g.id}>
                        <Link href={`${base}/travel-guide/${g.slug}`} className="hover:text-gold-400">
                          {g.city}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="relative min-h-72 lg:min-h-[26rem]" aria-hidden>
                {photos.length === 0 ? (
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_40%,#167c80_0%,transparent_60%)] opacity-50" />
                ) : (
                  photos.slice(0, 4).map((img, i) => (
                    // eslint-disable-next-line @next/next/no-img-element -- stored media is served as-is (D-045)
                    <img
                      key={img.url + i}
                      src={img.url}
                      alt=""
                      loading="lazy"
                      className={`absolute rounded-xl border-4 border-white object-cover shadow-2xl ${COLLAGE[i % COLLAGE.length]}`}
                      style={img.position ? { objectPosition: img.position } : undefined}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      );
    }
    case "experiences": {
      const [categories, products] = await Promise.all([getCategories(locale), getProductCards(locale)]);
      if (categories.length === 0) return null;
      const tiles = categories.slice(0, limit(5)).map((cat) => {
        const inCat = products.filter((p) => p.categoryKeys.includes(cat.key));
        return { ...cat, count: inCat.length, image: cat.image ?? inCat.find((p) => p.image)?.image ?? null };
      });
      return (
        <section className="bg-white py-16 lg:py-20">
          <div className="container-page">
            <SectionHeading title={c.title || t.lux.home.categoriesTitle} intro={c.intro} />
            <ul className="mt-10 grid auto-rows-[14rem] gap-5 sm:grid-cols-2 lg:auto-rows-[15rem] lg:grid-cols-4">
              {tiles.map((cat, i) => (
                <li
                  key={cat.key}
                  data-reveal
                  className={i === 0 ? "sm:col-span-2 sm:row-span-2" : i === 3 && tiles.length === 4 ? "lg:col-span-2" : ""}
                >
                  <Link
                    href={`${base}/${cat.appliesTo.includes("TOUR") && !cat.appliesTo.includes("EXCURSION") ? "tours" : "excursions"}?category=${cat.key}`}
                    className="group relative flex h-full flex-col justify-end overflow-hidden rounded-2xl bg-navy-950 p-6 text-white outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                  >
                    <MediaFrame
                      image={cat.image}
                      sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                      className="absolute! inset-0"
                      imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
                    />
                    <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent" />
                    <span className={`relative font-display ${i === 0 ? "text-4xl lg:text-5xl" : "text-[1.75rem]"} leading-tight`}>
                      {cat.name}
                    </span>
                    {cat.description && (
                      <span className={`relative mt-2 max-w-md text-sm text-white/80 ${i === 0 ? "" : "line-clamp-2"}`}>
                        {cat.description}
                      </span>
                    )}
                    {cat.count > 0 && (
                      <span className="relative mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-gold-400">
                        {countLabel(t, cat.count)}
                        <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "why_us": {
      const items = [1, 2, 3, 4].flatMap((n) =>
        c[`item${n}Title`] ? [{ title: c[`item${n}Title`], body: c[`item${n}Body`] ?? "" }] : [],
      );
      if (items.length === 0) return null;
      const whyPhoto = (await getHeroMedia({ posterAssetId: s.settings.posterAssetId }, locale)).poster;
      return (
        <section className="bg-grey-50 py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading title={c.title} />
            {whyPhoto && (
              <MediaFrame
                image={{ url: whyPhoto.url, alt: whyPhoto.alt, width: null, height: null, position: null }}
                sizes="100vw"
                className="mt-10 aspect-[21/9] rounded-2xl"
              />
            )}
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((it, i) => (
                <li key={it.title} data-reveal className="rounded-2xl border border-grey-200 bg-white p-7">
                  <span className="font-display text-3xl text-gold-500">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-3 font-display text-2xl text-navy-900">{it.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-grey-600">{it.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "reviews": {
      const reviews = await getLatestReviews(locale);
      if (reviews.length === 0) return null; // only real, approved reviews
      return (
        <section className="bg-white py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {reviews.slice(0, 3).map((r) => (
                <li key={r.id} data-reveal className="flex flex-col rounded-2xl border border-grey-200 bg-white p-8">
                  <p className="flex gap-1" aria-label={interpolate(t.home.ratingOutOf, { rating: r.rating })}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        aria-hidden
                        className={`size-3.5 ${i < r.rating ? "fill-gold-500 text-gold-500" : "text-grey-300"}`}
                      />
                    ))}
                  </p>
                  <blockquote className="mt-6 line-clamp-6 font-display text-2xl leading-snug text-navy-900">“{r.body}”</blockquote>
                  <p className="mt-auto pt-8 text-xs tracking-[0.12em] text-grey-500 uppercase rtl:tracking-normal">
                    {r.displayName}
                    {r.productTitle && <> · {interpolate(t.home.reviewFor, { title: r.productTitle })}</>}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "testimonials": {
      const items = await getTestimonials(locale, limit(3));
      if (items.length === 0) return null;
      return (
        <section className="bg-grey-50 py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {items.map((it) => (
                <li key={it.id} data-reveal className="flex flex-col gap-6 rounded-2xl bg-white p-8 shadow-[0_1px_2px_rgba(7,27,48,0.05)]">
                  <blockquote className="font-display text-2xl leading-snug text-navy-900">“{it.quote}”</blockquote>
                  <p className="mt-auto flex items-center gap-3 text-xs tracking-[0.12em] text-grey-500 uppercase rtl:tracking-normal">
                    {it.image && <MediaFrame image={it.image} sizes="44px" className="size-11 shrink-0 rounded-full" />}
                    <span>
                      {it.author}
                      {it.country && <> · {it.country}</>}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "reels": {
      const reels = await getReels(locale, limit(3));
      if (reels.length === 0) return null;
      return (
        <section className="container-page py-16 lg:py-24">
          <SectionHeading title={c.title} intro={c.intro} />
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {reels.map((r) => (
              <li key={r.id} className="flex flex-col gap-3">
                <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-navy-900 sm:aspect-[4/5]">
                  {r.video ? (
                    <video controls preload="none" playsInline poster={r.poster?.url} className="absolute inset-0 size-full object-cover" aria-label={r.title}>
                      <source src={r.video} />
                    </video>
                  ) : (
                    <iframe src={r.embed!} title={r.title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 size-full" />
                  )}
                </div>
                <p className="font-medium text-navy-900">
                  {r.socialUrl ? (
                    <a href={r.socialUrl} rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                      {r.title}
                    </a>
                  ) : (
                    r.title
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "tailor_made_cta": {
      const photo = (await getHeroMedia({ posterAssetId: s.settings.posterAssetId }, locale)).poster;
      return (
        <section className="bg-white py-10 lg:py-14">
          <div className="container-page">
            <div data-reveal className="relative isolate overflow-hidden rounded-3xl bg-navy-950 text-white">
              {photo && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- stored media is served as-is (D-045) */}
                  <img src={photo.url} alt="" loading="lazy" className="absolute inset-y-0 end-0 -z-10 h-full w-full object-cover lg:w-3/5" />
                  <span
                    aria-hidden
                    className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/90 to-navy-950/20 rtl:bg-gradient-to-l"
                  />
                </>
              )}
              <span aria-hidden className="absolute -end-20 -bottom-20 -z-10 size-72 rounded-full border border-gold-500/25" />
              <div className="max-w-2xl px-8 py-14 sm:px-12 lg:px-16 lg:py-20">
                <span aria-hidden className="block h-px w-12 bg-gold-500" />
                <h2 className="mt-7 font-display text-[clamp(2.3rem,4.4vw,3.8rem)] leading-[1.04] text-balance">{c.title}</h2>
                {c.body && <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/78">{c.body}</p>}
                {c.buttonLabel && (
                  <Link href={`${base}/tailor-made-tours`} className={`${goldBtn} mt-10`}>
                    {c.buttonLabel}
                    <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      );
    }
    case "journal": {
      const [articles, cats] = await Promise.all([getArticleCards(locale), getArticleCategories(locale)]);
      if (articles.length === 0) return null;
      return (
        <section className="bg-white py-16 lg:py-20">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} link={c.linkLabel ? { href: `${base}/blog`, label: c.linkLabel } : undefined} />
            <ul className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-3">
              {articles.slice(0, limit(3)).map((a) => (
                <li key={a.id} data-reveal>
                  <ArticleCard a={a} locale={locale} t={t} category={cats.find((x) => x.key === a.categoryKey)?.name} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "newsletter": {
      const company = await getCompany(locale);
      return (
        <section className="border-t border-grey-200 bg-white py-12 lg:py-14">
          <div data-reveal className="container-page grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] lg:items-center lg:gap-12">
            <div className="flex items-start gap-5">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-grey-200 text-navy-900">
                <Mail aria-hidden className="size-6" strokeWidth={1.4} />
              </span>
              <div>
                <h2 className="font-display text-3xl leading-tight text-navy-900">{c.title || t.newsletter.title}</h2>
                <p className="mt-1.5 text-sm text-grey-600">{c.body || t.newsletter.body}</p>
              </div>
            </div>
            <NewsletterForm
              locale={locale}
              labels={{
                email: t.newsletter.email,
                consent: t.newsletter.consent,
                subscribe: t.newsletter.subscribe,
                sending: t.forms.sending,
                sent: t.newsletter.sent,
                invalidEmail: t.forms.invalidEmail,
                consentRequired: t.forms.consentRequired,
                tooManyRequests: t.forms.tooManyRequests,
                generic: t.forms.generic,
                honeypot: t.forms.honeypot,
              }}
            />
            {company.social.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label={t.footer.social}>
                {company.social.map((x) => (
                  <li key={x.url}>
                    <a
                      href={x.url}
                      rel="noopener noreferrer"
                      className="flex h-10 items-center rounded-full border border-grey-200 px-4 text-xs font-medium text-navy-900 capitalize hover:border-teal-600 hover:text-teal-600"
                    >
                      {x.platform}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }
    default:
      return null;
  }
}

const COLLAGE = [
  "start-[6%] top-[14%] h-[58%] w-[34%] -rotate-6",
  "start-[33%] top-[6%] h-[66%] w-[36%] rotate-2 z-10",
  "start-[62%] top-[18%] h-[52%] w-[30%] rotate-6",
  "start-[40%] bottom-[4%] h-[34%] w-[28%] -rotate-3 z-20",
];

const goldBtn =
  "inline-flex items-center justify-center gap-2.5 rounded-full bg-gold-500 px-7 py-3.5 text-sm font-medium text-navy-950 transition-colors duration-300 hover:bg-gold-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const ghostBtn =
  "inline-flex items-center justify-center gap-2.5 rounded-full border border-white/70 px-7 py-3.5 text-sm font-medium text-white transition-colors duration-300 hover:bg-white hover:text-navy-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

function Eyebrow({ children, light, center }: { children: React.ReactNode; light?: boolean; center?: boolean }) {
  return (
    <p
      className={`flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] uppercase rtl:tracking-normal ${light ? "text-gold-400" : "text-gold-700"}`}
    >
      <span aria-hidden className="h-px w-8 bg-gold-500" />
      {children}
      {center && <span aria-hidden className="h-px w-8 bg-gold-500" />}
    </p>
  );
}

function SectionHeading({ title, intro, link }: { title?: string; intro?: string; link?: { href: string; label: string } }) {
  return (
    <div data-reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {title && (
          <h2 className="font-display text-[clamp(2.1rem,3.6vw,3rem)] leading-[1.08] font-normal text-balance text-navy-900">{title}</h2>
        )}
        {intro && <p className="mt-2 leading-relaxed text-grey-600">{intro}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          className="group inline-flex shrink-0 items-center gap-2 text-sm font-medium text-navy-900 outline-none hover:text-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          {link.label}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
        </Link>
      )}
    </div>
  );
}

/** Tour card from the mockup: photo with duration badge and title overlay, price bar below. */
function JourneyCard({ p, locale, t }: { p: ProductCardData; locale: Locale; t: Messages }) {
  const duration = durationLabel(t, p);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(7,27,48,0.06),0_12px_30px_-18px_rgba(7,27,48,0.35)] transition-shadow hover:shadow-[0_24px_50px_-24px_rgba(7,27,48,0.5)]">
      <div className="relative aspect-[4/3.4] overflow-hidden">
        <MediaFrame
          image={p.image}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="absolute! inset-0"
          imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
          label={t.site.noImage}
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
        {duration && (
          <span className="absolute start-4 top-4 rounded-full bg-teal-600 px-3 py-1 text-xs font-medium text-white">{duration}</span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <h3 className="font-display text-[1.65rem] leading-tight">
            <Link href={productHref(locale, p)} className="outline-none after:absolute after:inset-0 focus-visible:underline">
              {p.title}
            </Link>
          </h3>
          {p.destination && <p className="mt-1 text-sm text-white/80">{p.destination.name}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-5 py-4 text-sm">
        <span className="inline-flex items-center gap-1.5 text-grey-600">
          <Clock aria-hidden className="size-4" />
          {duration ?? "—"}
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
          {p.fromPrice ? (
            <>
              {t.site.from} <bdi className="tabular-nums">{money(p.fromPrice, p.currency, locale)}</bdi>
            </>
          ) : (
            t.site.priceOnRequest
          )}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
        </span>
      </div>
    </article>
  );
}

function ExcursionCard({ p, locale, t }: { p: ProductCardData; locale: Locale; t: Messages }) {
  const duration = durationLabel(t, p);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-grey-200 bg-white">
      <MediaFrame
        image={p.image}
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        className="aspect-[16/10]"
        imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
        label={t.site.noImage}
      />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="flex flex-wrap gap-x-3 text-xs text-grey-500">
          {p.destination && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-3.5" />
              {p.destination.name}
            </span>
          )}
          {duration && (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              {duration}
            </span>
          )}
        </p>
        <h3 className="font-display text-[1.4rem] leading-snug text-navy-900">
          <Link href={productHref(locale, p)} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {p.title}
          </Link>
        </h3>
        {p.summary && <p className="line-clamp-2 text-sm text-grey-600">{p.summary}</p>}
        <p className="mt-auto pt-2 text-sm font-medium text-navy-900">
          {p.fromPrice ? (
            <>
              {t.site.from} <bdi className="tabular-nums">{money(p.fromPrice, p.currency, locale)}</bdi>
            </>
          ) : (
            t.site.priceOnRequest
          )}
        </p>
      </div>
    </article>
  );
}

function PlaceCard({ d, locale, t, large }: { d: DestinationData; locale: Locale; t: Messages; large?: boolean }) {
  return (
    <article className="group relative h-full overflow-hidden rounded-2xl bg-navy-950 text-white">
      <MediaFrame
        image={d.image}
        sizes={large ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
        className="absolute! inset-0"
        imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
      />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        <h3 className={`font-display ${large ? "text-5xl" : "text-[2rem]"} leading-none`}>
          <Link href={`/${locale}/destinations/${d.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {d.name}
          </Link>
        </h3>
        {large && d.intro && <p className="mt-3 line-clamp-2 max-w-md text-sm text-white/80">{d.intro}</p>}
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-white/85">
          {d.productCount > 0 ? countLabel(t, d.productCount) : t.site.viewDetails}
          <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
        </p>
      </div>
    </article>
  );
}

/** Full-bleed cinematic hero: media behind an adjustable navy overlay; editorial serif headline and two pill CTAs. */
function HeroFrame({
  media,
  overlay = 0.45,
  eyebrow,
  title,
  body,
  primary,
  secondary,
}: {
  media?: React.ReactNode;
  overlay?: number;
  eyebrow?: string;
  title?: string;
  body?: string;
  primary: { href: string; label: string } | null;
  secondary: { href: string; label: string } | null;
}) {
  return (
    <section className="relative isolate flex min-h-[88svh] items-center overflow-hidden bg-navy-950 text-white lg:min-h-[92svh]">
      {media}
      <div aria-hidden className="absolute inset-0 -z-10 bg-navy-950" style={{ opacity: overlay * 0.55 }} />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(7,27,48,0.85)_0%,rgba(7,27,48,0.45)_45%,rgba(7,27,48,0)_80%)] rtl:bg-[linear-gradient(270deg,rgba(7,27,48,0.85)_0%,rgba(7,27,48,0.45)_45%,rgba(7,27,48,0)_80%)]"
        style={{ opacity: Math.min(1, overlay * 1.6) }}
      />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-navy-950/60 to-transparent" />
      <div className="container-page pt-28 pb-32 lg:pb-40">
        <div className="max-w-2xl">
          {eyebrow && (
            <div data-hero-item>
              <Eyebrow light>{eyebrow}</Eyebrow>
            </div>
          )}
          <h1 data-hero-item className="mt-6 font-display text-[clamp(2.9rem,6.4vw,5.6rem)] leading-[0.98] font-normal text-balance">
            {title}
          </h1>
          {body && (
            <p data-hero-item className="mt-6 max-w-xl text-base leading-relaxed text-white/85 lg:text-lg">
              {body}
            </p>
          )}
          {(primary || secondary) && (
            <div data-hero-item className="mt-10 flex flex-wrap items-center gap-4">
              {primary && (
                <Link href={primary.href} className={goldBtn}>
                  {primary.label}
                  <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
                </Link>
              )}
              {secondary && (
                <Link href={secondary.href} className={ghostBtn}>
                  {secondary.label}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Shown while sections stream in, and if no sections are configured. */
function HeroShell({ t, locale }: { t: Messages; locale: Locale }) {
  return (
    <HeroFrame
      eyebrow={t.home.eyebrow}
      title={t.home.heroTitle}
      body={t.home.heroBody}
      primary={{ href: `/${locale}/tours`, label: t.home.ctaExplore }}
      secondary={{ href: `/${locale}/tailor-made-tours`, label: t.home.ctaDesign }}
    />
  );
}

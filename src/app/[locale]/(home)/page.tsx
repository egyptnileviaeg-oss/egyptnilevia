import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { Suspense } from "react";
import { ArticleCard, DestinationCard, ProductCard } from "@/components/public/Cards";
import { JsonLd } from "@/components/public/JsonLd";
import { HeroVideo } from "@/components/public/HeroVideo";
import { NewsletterForm } from "@/components/public/forms/NewsletterForm";
import { HomeMotion } from "@/components/public/HomeMotion";
import { HomeSearch } from "@/components/public/HomeSearch";
import { countLabel } from "@/components/public/format";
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
  getHomepageSections,
  getLatestReviews,
  getProductCards,
  getReels,
  getTestimonials,
  type HomepageSectionView,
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
  switch (s.type) {
    case "hero": {
      const [media, destinations, categories] = await Promise.all([
        getHeroMedia(s.settings, locale),
        getDestinations(locale),
        getCategories(locale),
      ]);
      return (
        <>
          <HomeMotion />
          <HeroFrame
            media={<HeroVideo poster={media.poster} video={media.video} />}
            eyebrow={c.eyebrow}
            title={c.title}
            body={c.body}
            primary={
              c.primaryLabel ? { href: `${base}${c.primaryHref ?? "/tours"}`, label: c.primaryLabel } : null
            }
            secondary={
              c.secondaryLabel
                ? { href: `${base}${c.secondaryHref ?? "/tailor-made-tours"}`, label: c.secondaryLabel }
                : null
            }
            scroll={t.home.scrollHint}
          />
          <div className="relative z-10 bg-ivory-50 pb-4">
            <div className="container-page -translate-y-1/2 max-lg:translate-y-0 max-lg:pt-8">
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
        <section className="bg-ivory-50 pt-12 pb-20 lg:pt-8 lg:pb-32">
          <div
            data-reveal
            className={`container-page grid gap-12 lg:items-center lg:gap-20 ${image ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" : ""}`}
          >
            <div className={image ? "" : "mx-auto max-w-3xl text-center"}>
              {c.eyebrow && <Eyebrow>{c.eyebrow}</Eyebrow>}
              <h2 className="mt-5 font-display text-[clamp(2.4rem,4.6vw,4rem)] leading-[1.05] font-light text-balance text-navy-900">
                {c.title}
              </h2>
              {c.body && (
                <p className="mt-6 max-w-xl text-lg leading-relaxed whitespace-pre-line text-grey-700">
                  {c.body}
                </p>
              )}
            </div>
            {image && (
              <MediaFrame
                image={{ url: image.url, alt: image.alt, width: null, height: null, position: null }}
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="aspect-[4/5] lg:aspect-[5/6]"
              />
            )}
          </div>
        </section>
      );
    }
    case "featured_tours":
    case "featured_excursions": {
      const type = s.type === "featured_tours" ? "TOUR" : "EXCURSION";
      const limit = Number(s.settings.limit ?? 3);
      const cards = (await getProductCards(locale))
        .filter((p) => p.type === type)
        .sort(
          (a, b) =>
            Number(b.isFeatured) - Number(a.isFeatured) ||
            (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999),
        )
        .slice(0, limit);
      if (cards.length === 0) return null;
      const href = `${base}/${type === "TOUR" ? "tours" : "excursions"}`;
      return (
        <section className={type === "TOUR" ? "bg-white py-20 lg:py-28" : "bg-ivory-50 py-20 lg:py-28"}>
          <div className="container-page">
            <SectionHeading
              title={c.title}
              intro={c.intro}
              link={c.linkLabel ? { href, label: c.linkLabel } : undefined}
            />
            <ul className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((p) => (
                <li key={p.id} data-reveal>
                  <ProductCard p={p} locale={locale} t={t} />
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
      const list = (
        keys.length ? keys.map((k) => all.find((d) => d.key === k)).filter((d) => !!d) : all
      ).slice(0, Number(s.settings.limit ?? 3));
      if (list.length === 0) return null;
      return (
        <section className="bg-white py-20 lg:py-28">
          <div className="container-page">
            <SectionHeading
              title={c.title}
              intro={c.intro}
              link={c.linkLabel ? { href: `${base}/destinations`, label: c.linkLabel } : undefined}
            />
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {list.map((d, i) => (
                <li key={d.id} data-reveal>
                  <DestinationCard d={d} locale={locale} t={t} index={i} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "experiences": {
      const [categories, products] = await Promise.all([getCategories(locale), getProductCards(locale)]);
      if (categories.length === 0) return null;
      // Each experience is illustrated by a photo from one of its own published products.
      const tiles = categories.slice(0, 5).map((cat) => {
        const inCat = products.filter((p) => p.categoryKeys.includes(cat.key));
        return { ...cat, count: inCat.length, image: inCat.find((p) => p.image)?.image ?? null };
      });
      return (
        <section className="bg-ivory-50 py-20 lg:py-28">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-12 grid auto-rows-[15rem] gap-4 sm:grid-cols-2 lg:auto-rows-[17rem] lg:grid-cols-4">
              {tiles.map((cat, i) => (
                <li
                  key={cat.key}
                  data-reveal
                  className={
                    i === 0
                      ? "sm:col-span-2 sm:row-span-2"
                      : i === 3 && tiles.length === 5
                        ? "lg:col-span-2"
                        : ""
                  }
                >
                  <Link
                    href={`${base}/excursions?category=${cat.key}`}
                    className="group relative flex h-full flex-col justify-end overflow-hidden bg-navy-950 p-6 text-ivory-50 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                  >
                    <MediaFrame
                      image={cat.image}
                      sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                      className="absolute! inset-0"
                      imgClassName="transition-transform duration-700 ease-[var(--ease-brand)] group-hover:scale-[1.05]"
                    />
                    <span
                      aria-hidden
                      className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent"
                    />
                    <span className="relative text-[0.7rem] tracking-[0.3em] text-ivory-50/75">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`relative mt-2 font-display font-light ${i === 0 ? "text-5xl" : "text-3xl"}`}
                    >
                      {cat.name}
                    </span>
                    {cat.count > 0 && (
                      <span className="relative mt-1 text-sm text-ivory-50/80">
                        {countLabel(t, cat.count)}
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
        <section className="bg-white py-20 lg:py-28">
          <div className="container-page">
            <h2 className="max-w-2xl font-display text-[clamp(2.2rem,4vw,3.4rem)] leading-tight font-light text-navy-900">
              {c.title}
            </h2>
            {whyPhoto && (
              <MediaFrame
                image={{ url: whyPhoto.url, alt: whyPhoto.alt, width: null, height: null, position: null }}
                sizes="100vw"
                className="mt-12 aspect-[21/9]"
              />
            )}
            <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((it, i) => (
                <li key={it.title} data-reveal className="border-t border-navy-900/20 pt-6">
                  <span className="text-[0.7rem] tracking-[0.3em] text-grey-500">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 font-display text-2xl text-navy-900">{it.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-grey-700">{it.body}</p>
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
        <section className="bg-white py-20 lg:py-28">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-12 grid gap-px bg-grey-200 md:grid-cols-3">
              {reviews.slice(0, 3).map((r) => (
                <li key={r.id} data-reveal className="flex flex-col bg-white p-8 md:first:ps-0">
                  <p
                    className="flex gap-1"
                    aria-label={interpolate(t.home.ratingOutOf, { rating: r.rating })}
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        aria-hidden
                        className={`size-3.5 ${i < r.rating ? "fill-navy-900 text-navy-900" : "text-grey-300"}`}
                      />
                    ))}
                  </p>
                  <blockquote className="mt-6 line-clamp-6 font-display text-2xl leading-snug text-navy-900">
                    “{r.body}”
                  </blockquote>
                  <p className="mt-auto pt-8 text-xs tracking-[0.16em] text-grey-500 uppercase rtl:tracking-normal">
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
      const items = await getTestimonials(locale, Number(s.settings.limit ?? 3));
      if (items.length === 0) return null;
      return (
        <section className="bg-ivory-50 py-20 lg:py-28">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-12 grid gap-10 md:grid-cols-3">
              {items.map((it) => (
                <li key={it.id} data-reveal className="flex flex-col gap-6 border-t border-navy-900/20 pt-8">
                  <blockquote className="font-display text-2xl leading-snug text-navy-900">
                    “{it.quote}”
                  </blockquote>
                  <p className="mt-auto flex items-center gap-3 text-xs tracking-[0.16em] text-grey-500 uppercase rtl:tracking-normal">
                    {it.image && (
                      <MediaFrame image={it.image} sizes="44px" className="size-11 shrink-0 rounded-full" />
                    )}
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
      const reels = await getReels(locale, Number(s.settings.limit ?? 3));
      if (reels.length === 0) return null;
      return (
        <section className="container-page py-20 lg:py-28">
          <SectionHeading title={c.title} intro={c.intro} />
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {reels.map((r) => (
              <li key={r.id} className="flex flex-col gap-3">
                <div className="relative aspect-[9/16] overflow-hidden bg-navy-900 sm:aspect-[4/5]">
                  {r.video ? (
                    <video
                      controls
                      preload="none"
                      playsInline
                      poster={r.poster?.url}
                      className="absolute inset-0 size-full object-cover"
                      aria-label={r.title}
                    >
                      <source src={r.video} />
                    </video>
                  ) : (
                    <iframe
                      src={r.embed!}
                      title={r.title}
                      loading="lazy"
                      allow="encrypted-media; picture-in-picture; fullscreen"
                      className="absolute inset-0 size-full"
                    />
                  )}
                </div>
                <p className="font-medium text-navy-900">
                  {r.socialUrl ? (
                    <a
                      href={r.socialUrl}
                      rel="noopener noreferrer"
                      className="underline-offset-2 hover:underline"
                    >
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
        <section className="relative isolate overflow-hidden bg-navy-950 text-ivory-50">
          {photo && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- stored media is served as-is (D-045) */}
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                className="absolute inset-0 -z-10 size-full object-cover"
              />
              <span aria-hidden className="absolute inset-0 -z-10 bg-navy-950/75" />
            </>
          )}
          <div data-reveal className="container-page flex flex-col items-center py-24 text-center lg:py-36">
            <span aria-hidden className="h-12 w-px bg-ivory-50/40" />
            <h2 className="mt-10 max-w-4xl font-display text-[clamp(2.6rem,5.5vw,4.75rem)] leading-[1.05] font-light text-balance">
              {c.title}
            </h2>
            {c.body && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ivory-50/80">{c.body}</p>}
            {c.buttonLabel && (
              <Link href={`${base}/tailor-made-tours`} className={`${outlineBtn} mt-12`}>
                {c.buttonLabel}
              </Link>
            )}
          </div>
        </section>
      );
    }
    case "journal": {
      const [articles, cats] = await Promise.all([getArticleCards(locale), getArticleCategories(locale)]);
      if (articles.length === 0) return null;
      return (
        <section className="bg-white py-20 lg:py-28">
          <div className="container-page">
            <SectionHeading
              title={c.title}
              intro={c.intro}
              link={c.linkLabel ? { href: `${base}/travel-guide`, label: c.linkLabel } : undefined}
            />
            <ul className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-3">
              {articles.slice(0, 3).map((a) => (
                <li key={a.id} data-reveal>
                  <ArticleCard
                    a={a}
                    locale={locale}
                    t={t}
                    category={cats.find((x) => x.key === a.categoryKey)?.name}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "newsletter": {
      const nlPhoto = (await getHeroMedia({ posterAssetId: s.settings.posterAssetId }, locale)).poster;
      return (
        <section className="border-t border-grey-200 bg-ivory-50 py-20 lg:py-28">
          {nlPhoto && (
            <div className="container-page mb-12">
              <MediaFrame
                image={{ url: nlPhoto.url, alt: nlPhoto.alt, width: null, height: null, position: null }}
                sizes="100vw"
                className="aspect-[21/8]"
              />
            </div>
          )}
          <div
            data-reveal
            className="container-page grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-20"
          >
            <div>
              <h2 className="font-display text-[clamp(2.2rem,4vw,3.4rem)] leading-tight font-light text-navy-900">
                {c.title || t.newsletter.title}
              </h2>
              <p className="mt-4 max-w-xl text-grey-700">{c.body || t.newsletter.body}</p>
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
          </div>
        </section>
      );
    }
    default:
      return null;
  }
}

const outlineBtn =
  "inline-flex items-center justify-center border border-ivory-50/70 px-9 py-4 text-xs font-medium tracking-[0.25em] text-ivory-50 uppercase transition-colors duration-300 hover:bg-ivory-50 hover:text-navy-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ivory-50 rtl:tracking-normal";

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p
      className={`flex items-center gap-4 text-[0.7rem] font-medium tracking-[0.3em] uppercase rtl:tracking-normal ${light ? "text-ivory-50/85" : "text-grey-500"}`}
    >
      <span aria-hidden className={`h-px w-10 ${light ? "bg-ivory-50/70" : "bg-navy-900/40"}`} />
      {children}
    </p>
  );
}

function SectionHeading({
  title,
  intro,
  link,
}: {
  title?: string;
  intro?: string;
  link?: { href: string; label: string };
}) {
  return (
    <div data-reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {title && (
          <h2 className="font-display text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.08] font-light text-balance text-navy-900">
            {title}
          </h2>
        )}
        {intro && <p className="mt-4 leading-relaxed text-grey-700">{intro}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          className="group inline-flex shrink-0 items-center gap-3 border-b border-navy-900 pb-1.5 text-xs font-medium tracking-[0.22em] text-navy-900 uppercase outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rtl:tracking-normal"
        >
          {link.label}
          <ArrowRight
            aria-hidden
            className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100"
          />
        </Link>
      )}
    </div>
  );
}

/** Full-bleed cinematic hero: media behind a warm, dim overlay; serif headline, outlined and text calls to action. */
function HeroFrame({
  media,
  eyebrow,
  title,
  body,
  primary,
  secondary,
  scroll,
}: {
  media?: React.ReactNode;
  eyebrow?: string;
  title?: string;
  body?: string;
  primary: { href: string; label: string } | null;
  secondary: { href: string; label: string } | null;
  scroll: string;
}) {
  return (
    <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-navy-950 text-ivory-50">
      {media}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(14,10,6,0.72)_0%,rgba(14,10,6,0.45)_45%,rgba(14,10,6,0.15)_100%)] rtl:bg-[linear-gradient(270deg,rgba(14,10,6,0.72)_0%,rgba(14,10,6,0.45)_45%,rgba(14,10,6,0.15)_100%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[rgba(14,10,6,0.55)] via-transparent to-[rgba(14,10,6,0.35)]"
      />
      <div className="container-page pt-32 pb-36">
        <div className="max-w-3xl">
          {eyebrow && (
            <div data-hero-item>
              <Eyebrow light>{eyebrow}</Eyebrow>
            </div>
          )}
          <h1
            data-hero-item
            className="mt-8 font-display text-[clamp(3rem,7.4vw,6.75rem)] leading-[0.98] font-light text-balance"
          >
            {title}
          </h1>
          {body && (
            <p data-hero-item className="mt-8 max-w-xl text-base leading-relaxed text-ivory-50/80 lg:text-lg">
              {body}
            </p>
          )}
          {(primary || secondary) && (
            <div data-hero-item className="mt-12 flex flex-wrap items-center gap-x-10 gap-y-6">
              {primary && (
                <Link href={primary.href} className={outlineBtn}>
                  {primary.label}
                </Link>
              )}
              {secondary && (
                <Link
                  href={secondary.href}
                  className="group inline-flex items-center gap-3 text-xs font-medium tracking-[0.25em] text-ivory-50 uppercase outline-none focus-visible:underline rtl:tracking-normal"
                >
                  {secondary.label}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100"
                  />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-20 flex flex-col items-center gap-3 text-[0.62rem] tracking-[0.35em] text-ivory-50/70 uppercase max-lg:bottom-8 rtl:tracking-normal"
      >
        {scroll}
        <span className="h-10 w-px animate-pulse bg-ivory-50/50" />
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
      scroll={t.home.scrollHint}
    />
  );
}

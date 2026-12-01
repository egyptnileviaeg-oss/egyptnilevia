import type { Metadata } from "next";
import Link from "next/link";
import { Search, Star } from "lucide-react";
import { Suspense } from "react";
import { ArticleCard, DestinationCard, ProductCard } from "@/components/public/Cards";
import { JsonLd } from "@/components/public/JsonLd";
import { HeroVideo } from "@/components/public/HeroVideo";
import { NewsletterForm } from "@/components/public/forms/NewsletterForm";
import { ButtonLink } from "@/components/ui/Button";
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
      const media = await getHeroMedia(s.settings, locale);
      return (
        <section className="relative isolate flex min-h-[88svh] items-end overflow-hidden bg-navy-950 text-ivory-50">
          <HeroVideo poster={media.poster} video={media.video} />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950/90 via-navy-950/40 to-navy-950/30"
          />
          <div className="container-page pt-40 pb-16 lg:pb-24">
            <div className="max-w-4xl">
              {c.eyebrow && (
                <p className="eyebrow mb-6 flex items-center gap-4 text-ivory-50/80">
                  <span aria-hidden className="h-px w-10 bg-gold-500" />
                  {c.eyebrow}
                </p>
              )}
              <h1 className="text-display-xl text-balance">{c.title}</h1>
              {c.body && (
                <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ivory-50/85 lg:text-xl">{c.body}</p>
              )}
              <div className="mt-10 flex flex-wrap gap-4">
                {c.primaryLabel && (
                  <ButtonLink href={`${base}${c.primaryHref ?? "/tours"}`} variant="light" size="lg">
                    {c.primaryLabel}
                  </ButtonLink>
                )}
                {c.secondaryLabel && (
                  <ButtonLink
                    href={`${base}${c.secondaryHref ?? "/tailor-made-tours"}`}
                    variant="inverse"
                    size="lg"
                  >
                    {c.secondaryLabel}
                  </ButtonLink>
                )}
              </div>
              <form
                role="search"
                action={`${base}/search`}
                method="get"
                className="mt-10 flex max-w-xl border border-ivory-50/30 bg-white/10 backdrop-blur-sm"
              >
                <label htmlFor="hero-q" className="sr-only">
                  {t.home.searchLabel}
                </label>
                <input
                  id="hero-q"
                  name="q"
                  type="search"
                  maxLength={100}
                  placeholder={t.home.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-ivory-50 outline-none placeholder:text-ivory-50/70 focus-visible:ring-2 focus-visible:ring-ivory-50 focus-visible:ring-inset"
                />
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-ivory-50 px-5 text-sm font-medium text-navy-900 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory-50"
                >
                  <Search aria-hidden className="size-4" />
                  {t.home.searchButton}
                </button>
              </form>
            </div>
          </div>
        </section>
      );
    }
    case "intro":
      return (
        <section className="container-page py-20 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            {c.eyebrow && <p className="eyebrow text-gold-700">{c.eyebrow}</p>}
            <h2 className="mt-4 text-display-lg text-balance text-navy-900">{c.title}</h2>
            {c.body && <p className="mt-6 text-lg leading-relaxed text-grey-700">{c.body}</p>}
          </div>
        </section>
      );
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
        <section className="container-page py-16 lg:py-20">
          <SectionHeading
            title={c.title}
            intro={c.intro}
            link={c.linkLabel ? { href, label: c.linkLabel } : undefined}
          />
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((p) => (
              <li key={p.id}>
                <ProductCard p={p} locale={locale} t={t} />
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "destinations": {
      const keys = Array.isArray(s.settings.keys) ? (s.settings.keys as string[]) : [];
      const all = await getDestinations(locale);
      const list = (
        keys.length ? keys.map((k) => all.find((d) => d.key === k)).filter((d) => !!d) : all
      ).slice(0, Number(s.settings.limit ?? 4));
      if (list.length === 0) return null;
      return (
        <section className="bg-ivory-50 py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading
              title={c.title}
              intro={c.intro}
              link={c.linkLabel ? { href: `${base}/destinations`, label: c.linkLabel } : undefined}
            />
            <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {list.map((d, i) => (
                <li key={d.id}>
                  <DestinationCard d={d} locale={locale} t={t} index={i} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
    case "experiences": {
      const categories = await getCategories(locale);
      if (categories.length === 0) return null;
      return (
        <section className="container-page py-16 lg:py-24">
          <SectionHeading title={c.title} intro={c.intro} />
          <ul className="mt-10 grid gap-px border border-grey-200 bg-grey-200 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat, i) => (
              <li key={cat.key} className="bg-white">
                <Link
                  href={`${base}/excursions?category=${cat.key}`}
                  className="group flex h-full flex-col gap-6 p-8 outline-none hover:bg-ivory-50 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset"
                >
                  <span className="eyebrow text-gold-700">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-3xl text-navy-900 group-hover:underline">
                    {cat.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "why_us": {
      const items = [1, 2, 3, 4].flatMap((n) =>
        c[`item${n}Title`] ? [{ title: c[`item${n}Title`], body: c[`item${n}Body`] ?? "" }] : [],
      );
      if (items.length === 0) return null;
      return (
        <section className="bg-navy-950 py-16 text-ivory-50 lg:py-24">
          <div className="container-page">
            <h2 className="text-display-md">{c.title}</h2>
            <ul className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((it) => (
                <li key={it.title} className="border-t border-gold-500/60 pt-6">
                  <h3 className="font-display text-2xl">{it.title}</h3>
                  <p className="mt-3 text-sm text-ivory-50/80">{it.body}</p>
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
        <section className="container-page py-16 lg:py-24">
          <SectionHeading title={c.title} intro={c.intro} />
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {reviews.slice(0, 3).map((r) => (
              <li key={r.id} className="border border-grey-200 p-6">
                <p
                  className="flex gap-0.5"
                  aria-label={interpolate(t.home.ratingOutOf, { rating: r.rating })}
                >
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      aria-hidden
                      className={`size-4 ${i < r.rating ? "fill-gold-500 text-gold-500" : "text-grey-300"}`}
                    />
                  ))}
                </p>
                <blockquote className="mt-4 line-clamp-6 text-charcoal-900">{r.body}</blockquote>
                <p className="mt-4 text-sm text-grey-500">
                  {r.displayName}
                  {r.productTitle && <> · {interpolate(t.home.reviewFor, { title: r.productTitle })}</>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "testimonials": {
      const items = await getTestimonials(locale, Number(s.settings.limit ?? 3));
      if (items.length === 0) return null;
      return (
        <section className="bg-ivory-50 py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading title={c.title} intro={c.intro} />
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {items.map((it) => (
                <li key={it.id} className="flex flex-col gap-4 border border-grey-200 bg-white p-6">
                  <blockquote className="text-lg text-charcoal-900">“{it.quote}”</blockquote>
                  <p className="mt-auto flex items-center gap-3 text-sm text-grey-500">
                    {it.image && (
                      <MediaFrame image={it.image} sizes="40px" className="size-10 shrink-0 rounded-full" />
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
        <section className="container-page py-16 lg:py-24">
          <SectionHeading title={c.title} intro={c.intro} />
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
    case "tailor_made_cta":
      return (
        <section className="bg-navy-900 text-ivory-50">
          <div className="container-page flex flex-col items-start gap-8 py-16 lg:flex-row lg:items-center lg:justify-between lg:py-20">
            <div className="max-w-2xl">
              <h2 className="text-display-md text-balance">{c.title}</h2>
              {c.body && <p className="mt-4 text-lg text-ivory-50/85">{c.body}</p>}
            </div>
            {c.buttonLabel && (
              <ButtonLink href={`${base}/tailor-made-tours`} variant="light" size="lg">
                {c.buttonLabel}
              </ButtonLink>
            )}
          </div>
        </section>
      );
    case "journal": {
      const [articles, cats] = await Promise.all([getArticleCards(locale), getArticleCategories(locale)]);
      if (articles.length === 0) return null;
      return (
        <section className="container-page py-16 lg:py-24">
          <SectionHeading
            title={c.title}
            intro={c.intro}
            link={c.linkLabel ? { href: `${base}/travel-guide`, label: c.linkLabel } : undefined}
          />
          <ul className="mt-10 grid gap-10 md:grid-cols-3">
            {articles.slice(0, 3).map((a) => (
              <li key={a.id}>
                <ArticleCard
                  a={a}
                  locale={locale}
                  t={t}
                  category={cats.find((x) => x.key === a.categoryKey)?.name}
                />
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "newsletter":
      return (
        <section className="border-t border-grey-200 bg-ivory-50 py-16 lg:py-20">
          <div className="container-page grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-display-md text-navy-900">{c.title || t.newsletter.title}</h2>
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
    default:
      return null;
  }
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
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {title && <h2 className="text-display-md text-balance text-navy-900">{title}</h2>}
        {intro && <p className="mt-3 text-grey-700">{intro}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          className="shrink-0 text-sm font-medium text-navy-900 underline underline-offset-4 hover:text-blue-600"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}

/** Shown while sections stream in, and if no sections are configured: the brand hero from the UI catalog. */
function HeroShell({ t, locale }: { t: Messages; locale: Locale }) {
  return (
    <section className="relative isolate flex min-h-[88svh] items-end overflow-hidden bg-navy-950 text-ivory-50">
      <div className="container-page pt-40 pb-16 lg:pb-24">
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

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { interpolate } from "@/i18n/format";
import { embedFor } from "@/lib/content/embed";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import type { GuideDetail } from "@/server/modules/public";
import type { GuideSection } from "@/server/modules/cms/guides";
import { ButtonLink } from "@/components/ui/Button";
import { ProductGrid } from "./Cards";
import { PhotoCarousel } from "./Gallery";
import { galleryLabels } from "./gallery-labels";
import { Breadcrumbs } from "./PageHeader";
import { MediaFrame } from "./Media";

/**
 * Editorial city guide layout (D-064), shared by the public page and the dashboard preview. Hidden
 * and empty sections never render, so a guide shows only what the editor wrote.
 */
export function GuideView({ g, locale, t, preview = false }: { g: GuideDetail; locale: Locale; t: Messages; preview?: boolean }) {
  const base = `/${locale}`;
  const heading = (s: GuideSection) =>
    s.heading || interpolate((s.type === "custom" ? "" : t.lux.guide.sections[s.type]), { city: g.city }) || g.title;
  const toc = g.sections.filter((s) => s.type !== "video" && heading(s));
  const experiences = [...g.tours, ...g.excursions];
  return (
    <article>
      {preview && (
        <p className="sticky top-0 z-50 bg-gold-500 px-4 py-2 text-center text-sm font-medium text-navy-950">{t.lux.guide.preview}</p>
      )}
      <header className="relative isolate flex min-h-[70svh] items-end overflow-hidden bg-navy-950 text-white">
        {g.hero && (
          <MediaFrame image={g.hero} sizes="100vw" priority className="absolute! inset-0 -z-20" />
        )}
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950 via-navy-950/40 to-navy-950/30" />
        <div className="container-page pt-36 pb-14 lg:pb-20">
          <div className="text-white/80 [&_a:hover]:text-white [&_span]:text-white/80 [&_li>span[aria-current]]:text-white">
            <Breadcrumbs light
              label={t.site.breadcrumb}
              items={[
                { href: base, label: t.nav.home },
                { href: `${base}/travel-guide`, label: t.lux.nav.travelGuide },
                { label: g.city },
              ]}
            />
          </div>
          <p className="mt-8 flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] text-gold-400 uppercase rtl:tracking-normal">
            <span aria-hidden className="h-px w-8 bg-gold-500" />
            {t.lux.guide.eyebrow}
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-[clamp(3rem,7vw,6rem)] leading-[0.98] text-balance">{g.title}</h1>
          {g.excerpt && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/85">{g.excerpt}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={`${base}/tours?destination=${g.destinationKey}`} variant="light">
              {interpolate(t.product.exploreTours, { city: g.city })}
            </ButtonLink>
            <ButtonLink href={`${base}/excursions?destination=${g.destinationKey}`} variant="inverse">
              {interpolate(t.product.exploreExcursions, { city: g.city })}
            </ButtonLink>
          </div>
        </div>
      </header>

      <div className="container-page grid gap-12 py-14 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 lg:py-20">
        {toc.length > 1 ? (
          <nav aria-label={t.lux.guide.inThisGuide} className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-gold-700 uppercase rtl:tracking-normal">
              {t.lux.guide.inThisGuide}
            </p>
            <ol className="mt-4 flex flex-col gap-2 border-s border-grey-200 text-sm max-lg:flex-row max-lg:flex-wrap max-lg:gap-x-5 max-lg:border-s-0">
              {toc.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ms-px block border-s border-transparent ps-4 text-grey-600 hover:border-teal-600 hover:text-navy-900 max-lg:ps-0">
                    <span className="me-2 font-display text-gold-700">{String(i + 1).padStart(2, "0")}</span>
                    {heading(s)}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        ) : (
          <span className="max-lg:hidden" />
        )}
        <div className="min-w-0">
          {g.intro && (
            <p className="font-display text-[clamp(1.5rem,2.4vw,2rem)] leading-snug text-navy-900 first-letter:float-start first-letter:me-3 first-letter:font-display first-letter:text-7xl first-letter:leading-[0.8] first-letter:text-gold-500">
              {g.intro}
            </p>
          )}
          {g.sections.map((s, i) => (
            <GuideBlock key={s.id} s={s} n={toc.indexOf(s) + 1} heading={heading(s)} g={g} first={i === 0 && !g.intro} t={t} />
          ))}
        </div>
      </div>

      {experiences.length > 0 && (
        <section aria-labelledby="guide-experiences" className="bg-grey-50 py-16 lg:py-20">
          <div className="container-page">
            <h2 id="guide-experiences" className="font-display text-[clamp(2rem,3.4vw,2.9rem)] text-navy-900">
              {interpolate(t.lux.guide.experiences, { city: g.city })}
            </h2>
            <p className="mt-2 text-grey-600">{t.lux.guide.experiencesIntro}</p>
            <div className="mt-10">
              <ProductGrid items={experiences.slice(0, 6)} locale={locale} t={t} />
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              {g.tours.length > 0 && (
                <ButtonLink href={`${base}/tours?destination=${g.destinationKey}`}>{interpolate(t.product.exploreTours, { city: g.city })}</ButtonLink>
              )}
              {g.excursions.length > 0 && (
                <ButtonLink href={`${base}/excursions?destination=${g.destinationKey}`} variant="secondary">
                  {interpolate(t.product.exploreExcursions, { city: g.city })}
                </ButtonLink>
              )}
            </div>
          </div>
        </section>
      )}

      {(g.relatedDestinations.length > 0 || g.otherGuides.length > 0) && (
        <section className="bg-white py-16 lg:py-20">
          <div className="container-page grid gap-14 lg:grid-cols-2">
            {g.relatedDestinations.length > 0 && (
              <div>
                <h2 className="font-display text-3xl text-navy-900">{t.lux.guide.relatedDestinations}</h2>
                <ul className="mt-6 grid grid-cols-2 gap-4">
                  {g.relatedDestinations.map((d) => (
                    <li key={d.id}>
                      <Link href={`${base}/destinations/${d.slug}`} className="group relative block aspect-[4/3] overflow-hidden rounded-xl bg-navy-950">
                        <MediaFrame image={d.image} sizes="25vw" className="absolute! inset-0" imgClassName="transition-transform duration-700 group-hover:scale-105" />
                        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/80 to-transparent" />
                        <span className="absolute bottom-4 start-4 font-display text-2xl text-white">{d.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {g.otherGuides.length > 0 && (
              <div>
                <h2 className="font-display text-3xl text-navy-900">{t.lux.guide.moreGuides}</h2>
                <ul className="mt-6 divide-y divide-grey-200 border-y border-grey-200">
                  {g.otherGuides.map((o) => (
                    <li key={o.id}>
                      <Link href={`${base}/travel-guide/${o.slug}`} className="group flex items-center gap-4 py-4">
                        <MediaFrame image={o.image} sizes="96px" className="size-16 shrink-0 rounded-lg" />
                        <span className="flex-1">
                          <span className="block font-display text-xl text-navy-900 group-hover:text-teal-600">{o.title}</span>
                          {o.excerpt && <span className="line-clamp-1 text-sm text-grey-500">{o.excerpt}</span>}
                        </span>
                        <ArrowRight aria-hidden className="size-4 text-gold-700 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </article>
  );
}

const PLAN = new Set(["best_time", "weather", "transport", "stay"]);

function GuideBlock({ s, n, heading, g, first, t }: { s: GuideSection; n: number; heading: string; g: GuideDetail; first: boolean; t: Messages }) {
  const paragraphs = s.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const items = s.items.filter((i) => i.title || i.text);
  const head = (
    <h2 className="flex items-baseline gap-4 font-display text-[clamp(1.9rem,3vw,2.6rem)] leading-tight text-navy-900">
      {n > 0 && <span className="text-[0.6em] text-gold-500">{String(n).padStart(2, "0")}</span>}
      {heading}
    </h2>
  );
  const body = paragraphs.map((p, i) => (
    <p key={i} className="mt-5 text-[1.05rem] leading-[1.85] whitespace-pre-line text-grey-700">
      {p}
    </p>
  ));
  const wrap = (children: React.ReactNode, extra = "") => (
    <section id={s.id} className={`scroll-mt-28 ${first ? "" : "mt-16 border-t border-grey-200 pt-14"} ${extra}`}>
      {children}
    </section>
  );

  if (s.type === "gallery") {
    if (g.gallery.length === 0) return null;
    return wrap(
      <>
        {head}
        {body}
        <div className="mt-8">
          <PhotoCarousel images={g.gallery.map((x) => ({ ...x.image, alt: x.caption || x.image.alt }))} labels={galleryLabels(t)} title={heading} />
        </div>
      </>,
    );
  }
  if (s.type === "video") {
    const src = embedFor(s.videoUrl);
    if (!src) return null;
    return wrap(
      <>
        {s.heading && head}
        <div className="relative mt-6 aspect-video overflow-hidden rounded-2xl bg-navy-950">
          <iframe src={src} title={heading} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 size-full" />
        </div>
      </>,
    );
  }
  if (s.type === "faq") {
    return wrap(
      <>
        {head}
        {body}
        <div className="mt-6 divide-y divide-grey-200 border-y border-grey-200">
          {items.map((it, i) => (
            <details key={i} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-medium text-navy-900 [&::-webkit-details-marker]:hidden">
                {it.title}
                <span aria-hidden className="text-xl leading-none text-gold-700 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 whitespace-pre-line text-grey-700">{it.text}</p>
            </details>
          ))}
        </div>
      </>,
    );
  }
  if (s.type === "tips") {
    return wrap(
      <>
        {head}
        {body}
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {items.map((it, i) => (
            <li key={i} className="flex gap-3 rounded-xl border border-grey-200 p-5">
              <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-600" />
              <span>
                {it.title && <span className="block font-medium text-navy-900">{it.title}</span>}
                {it.text && <span className="mt-1 block text-sm leading-relaxed text-grey-600">{it.text}</span>}
              </span>
            </li>
          ))}
        </ul>
      </>,
    );
  }
  if (items.length > 0) {
    // Attractions, things to do, food, shopping and local experiences: numbered editorial cards.
    return wrap(
      <>
        {head}
        {body}
        <ol className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map((it, i) => (
            <li key={i} className="rounded-2xl border border-grey-200 bg-white p-6">
              <span className="font-display text-2xl text-gold-500">{String(i + 1).padStart(2, "0")}</span>
              {it.title && <h3 className="mt-2 font-display text-2xl text-navy-900">{it.title}</h3>}
              {it.text && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-grey-600">{it.text}</p>}
            </li>
          ))}
        </ol>
      </>,
    );
  }
  if (PLAN.has(s.type)) {
    return wrap(
      <div className="rounded-2xl bg-navy-950 p-8 text-white lg:p-10">
        <h2 className="font-display text-3xl">{heading}</h2>
        {paragraphs.map((p, i) => (
          <p key={i} className="mt-4 leading-relaxed whitespace-pre-line text-white/80">
            {p}
          </p>
        ))}
      </div>,
    );
  }
  return wrap(
    <>
      {head}
      {body}
    </>,
  );
}

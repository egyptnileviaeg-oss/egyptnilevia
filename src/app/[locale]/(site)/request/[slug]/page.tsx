import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { CalendarDays, Clock, MessageCircle, ShieldCheck } from "lucide-react";
import { cruiseFormLabels } from "@/components/public/CruiseBlocks";
import { durationLabel } from "@/components/public/format";
import { CruiseRequestForm } from "@/components/public/forms/CruiseRequestForm";
import { PageHeader } from "@/components/public/PageHeader";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { siteUrl } from "@/lib/seo";
import { readBookingProduct } from "@/server/modules/booking";

type Props = PageProps<"/[locale]/request/[slug]">;

// Live data, never cached (like /book).
export const instant = false;

/**
 * Quote request "checkout" for tours and excursions without prices, mostly multi-day tours (D-072): date,
 * travellers and contact details, no payment step. It saves an enquiry (dashboard) and emails the team and
 * the traveller. Priced products go to the normal checkout instead.
 */
async function load(locale: Locale, slug: string) {
  await connection();
  return readBookingProduct(locale, slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const p = await load(locale, decodeURIComponent((await params).slug));
  if (!p) notFound();
  return { title: interpolate(t.booking.requestTitle, { title: p.title }), robots: { index: false, follow: false } };
}

export default async function RequestPage({ params }: Props) {
  const { locale, t } = await getMessages();
  const p = await load(locale, decodeURIComponent((await params).slug));
  if (!p) notFound();
  if (p.bookable) redirect(`/${locale}/book/${p.slug}`);
  const section = p.type === "TOUR" ? "tours" : "excursions";
  const productHref = `/${locale}/${section}/${p.slug}`;
  const c = t.lux.cruise;
  const duration = durationLabel(t, p);
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[
          { href: `/${locale}`, label: t.nav.home },
          { href: `/${locale}/${section}`, label: p.type === "TOUR" ? t.catalog.toursTitle : t.catalog.excursionsTitle },
          { href: productHref, label: p.title },
          { label: t.booking.quoteButton },
        ]}
        title={interpolate(t.booking.requestTitle, { title: p.title })}
        intro={t.booking.quoteIntro}
      />
      <section className="container-page grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 lg:py-16">
        <div className="rounded-[24px] border border-grey-200 bg-white p-5 shadow-card sm:p-8">
          <CruiseRequestForm
            kind="tour"
            locale={locale}
            cruise={p.title}
            code={p.code}
            sourcePage={siteUrl(productHref)}
            categories={[]}
            cabins={[]}
            labels={{ ...cruiseFormLabels(t), send: t.tailorMade.submit, sentBody: t.contact.sentBody }}
          />
        </div>
        <aside className="h-fit rounded-[24px] border border-grey-200 bg-white p-6 shadow-card lg:sticky lg:top-28">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold-700 uppercase">{t.booking.quoteSummary}</p>
          <h2 className="mt-3 font-display text-2xl leading-tight text-navy-900">{p.title}</h2>
          <ul className="mt-5 space-y-3 border-t border-grey-200 pt-5 text-sm text-grey-700">
            {duration && (
              <li className="flex items-center gap-2.5">
                <Clock aria-hidden className="size-4 shrink-0 text-teal-600" />
                {duration}
              </li>
            )}
            <li className="flex items-center gap-2.5">
              <CalendarDays aria-hidden className="size-4 shrink-0 text-teal-600" />
              {t.site.priceOnRequest}
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck aria-hidden className="size-4 shrink-0 text-teal-600" />
              {c.promise2}
            </li>
            <li className="flex items-center gap-2.5">
              <MessageCircle aria-hidden className="size-4 shrink-0 text-teal-600" />
              {c.promise1}
            </li>
          </ul>
        </aside>
      </section>
    </>
  );
}

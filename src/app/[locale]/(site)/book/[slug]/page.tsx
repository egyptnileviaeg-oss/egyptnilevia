import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookingFlow } from "@/components/public/booking/BookingFlow";
import { intlLocale } from "@/components/public/format";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { countryOptions } from "@/lib/countries";
import { getSession } from "@/server/modules/auth/session";
import { readBookingProduct, readCustomerContact, type BookingProduct } from "@/server/modules/booking";
import { cairoDate } from "@/server/modules/booking/time";

type Props = PageProps<"/[locale]/book/[slug]">;

/** Live data (places change by the minute): checked before rendering, never cached (D-035, D-042). */
export const instant = false;

async function load(locale: Locale, slug: string) {
  await connection();
  return readBookingProduct(locale, slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const p = await load(locale, decodeURIComponent((await params).slug));
  if (!p) notFound();
  return {
    title: interpolate(p.bookingMode === "INSTANT" ? t.booking.title : t.booking.requestTitle, {
      title: p.title,
    }),
    robots: { index: false, follow: false },
  };
}

export default async function BookPage({ params }: Props) {
  const { locale, t } = await getMessages();
  const slug = decodeURIComponent((await params).slug);
  const p = await load(locale, slug);
  if (!p) notFound();
  // Without prices there is nothing to pay: the quote request page takes over (D-072).
  if (!p.bookable) redirect(`/${locale}/request/${p.slug}`);
  const section = p.type === "TOUR" ? "tours" : "excursions";
  const productHref = `/${locale}/${section}/${p.slug}`;
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[
          { href: `/${locale}`, label: t.nav.home },
          {
            href: `/${locale}/${section}`,
            label: p.type === "TOUR" ? t.catalog.toursTitle : t.catalog.excursionsTitle,
          },
          { href: productHref, label: p.title },
          { label: p.bookingMode === "INSTANT" ? t.booking.bookNow : t.booking.requestToBook },
        ]}
        title={interpolate(p.bookingMode === "INSTANT" ? t.booking.title : t.booking.requestTitle, {
          title: p.title,
        })}
        intro={t.booking.intro}
      />
      <section className="container-page py-12 lg:py-16">
        {p.bookable ? (
          <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
            <Flow locale={locale} t={t} product={p} returnTo={`/${locale}/book/${p.slug}`} />
          </Suspense>
        ) : (
          <div className="max-w-2xl border border-grey-200 bg-ivory-50 p-6">
            <p className="text-grey-700">{t.booking.notBookable}</p>
            <ButtonLink href={`/${locale}/contact?product=${encodeURIComponent(p.code)}`} rel="nofollow" className="mt-5">
              {t.product.enquireButton}
            </ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}

async function Flow({
  locale,
  t,
  product,
  returnTo,
}: {
  locale: Locale;
  t: Messages;
  product: BookingProduct;
  returnTo: string;
}) {
  const session = await getSession();
  const prefill = session?.user.kind === "CUSTOMER" ? await readCustomerContact(session.user.id) : null;
  return (
    <BookingFlow
      locale={locale}
      t={t.booking}
      honeypotLabel={t.forms.honeypot}
      product={product}
      prefill={prefill}
      countries={countryOptions(intlLocale(locale))}
      today={cairoDate(new Date())}
      links={{
        terms: `/${locale}/legal/terms-of-service`,
        signIn: session ? null : `/${locale}/login?next=${encodeURIComponent(returnTo)}`,
        track: `/${locale}/track-booking`,
        more: `/${locale}/${product.type === "TOUR" ? "tours" : "excursions"}`,
      }}
    />
  );
}

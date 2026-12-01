import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewForm } from "@/components/customer/PortalForms";
import { dayLabel, momentLabel, panel, PortalTitle, TextLink } from "@/components/customer/portal-ui";
import { intlLocale } from "@/components/public/format";
import { Alert } from "@/components/ui/Feedback";
import { Skeleton, StatusPill, type StatusTone } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { countryOptions } from "@/lib/countries";
import { requireCustomer } from "@/server/modules/auth/session";
import { listMyReviews, listReviewable, readMyProfile } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.reviews.title, robots: { index: false, follow: false } };
}

const TONES: Record<string, StatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  HIDDEN: "neutral",
};

export default async function ReviewsPage({ searchParams }: PageProps<"/[locale]/customer/reviews">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.reviews.title} intro={t.portal.reviews.intro} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Reviews locale={locale} t={t} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reviews({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer/reviews">["searchParams"];
}) {
  const sp = await searchParams;
  const { user } = await requireCustomer(locale, `/${locale}/customer/reviews`);
  const [reviewable, mine, profile] = await Promise.all([
    listReviewable(user.id),
    listMyReviews(user.id),
    readMyProfile(user.id),
  ]);
  const r = t.portal.reviews;
  const wanted = typeof sp.booking === "string" ? sp.booking.toUpperCase() : "";
  // Only a completed booking of this customer without a review opens the form.
  const selected = reviewable.find((x) => x.reference === wanted);
  const base = `/${locale}/customer/reviews`;
  return (
    <div className="flex flex-col gap-6">
      {sp.sent === "1" && <Alert tone="success">{r.sent}</Alert>}
      {selected && (
        <ReviewForm
          locale={locale}
          t={r}
          sending={t.forms.sending}
          booking={{ reference: selected.reference, title: selected.title }}
          defaultName={user.name}
          defaultCountry={profile?.country ?? ""}
          countries={countryOptions(intlLocale(locale))}
        />
      )}

      <section aria-labelledby="to-review" className={panel}>
        <h2 id="to-review" className="text-lg font-semibold text-navy-900">
          {r.toReview}
        </h2>
        {reviewable.length === 0 ? (
          <p className="mt-3 text-grey-700">{r.noneToReview}</p>
        ) : (
          <ul className="mt-4 divide-y divide-grey-200">
            {reviewable.map((x) => (
              <li key={x.reference} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-medium text-charcoal-900">{x.title}</span>
                  <span className="block text-sm text-grey-500">
                    {dayLabel(x.travelDate, locale)} · <bdi className="font-mono">{x.reference}</bdi>
                  </span>
                </span>
                {x.reference !== selected?.reference && (
                  <TextLink href={`${base}?booking=${x.reference}`}>{r.write}</TextLink>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mine" className={panel}>
        <h2 id="mine" className="text-lg font-semibold text-navy-900">
          {r.mine}
        </h2>
        {mine.length === 0 ? (
          <p className="mt-3 text-grey-700">{r.noneMine}</p>
        ) : (
          <ul className="mt-4 divide-y divide-grey-200">
            {mine.map((x) => (
              <li key={x.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium text-charcoal-900">{x.product}</p>
                  <StatusPill tone={TONES[x.status] ?? "neutral"}>
                    {r.statuses[x.status as keyof typeof r.statuses] ?? x.status}
                  </StatusPill>
                </div>
                <p className="mt-1 text-sm text-grey-500">
                  {interpolate(r.ratingValue, { count: x.rating })} · {momentLabel(x.createdAt, locale)} ·{" "}
                  <bdi className="font-mono">{x.reference}</bdi>
                </p>
                {x.title && <p className="mt-2 font-medium text-charcoal-900">{x.title}</p>}
                <p className="mt-1 whitespace-pre-line text-grey-700">{x.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

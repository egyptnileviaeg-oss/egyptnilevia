import type { Metadata } from "next";
import Link from "next/link";
import { isLocale, localeInfo, locales } from "@/i18n/config";
import { env } from "@/server/env";
import { requireStaff } from "@/server/modules/auth/session";
import { renderBookingEmail } from "@/server/modules/email/booking-templates";
import { renderSupportReply } from "@/server/modules/email/customer-templates";
import { renderEnquiryReceived, renderNewsletterConfirm } from "@/server/modules/email/public-templates";
import { renderResetPassword, renderVerifyEmail, type RenderedEmail } from "@/server/modules/email/templates";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader, str } from "../../ui";

export const metadata: Metadata = { title: "Email templates" };

/** Every customer email, rendered with sample details, so each language and right-to-left layout can be checked. */
function samples(locale: string): [string, RenderedEmail][] {
  const site = env().APP_URL;
  const booking = (kind: "confirmed" | "request" | "awaiting" | "cancelled") =>
    renderBookingEmail({
      kind,
      locale,
      reference: "EN-24-7Q4K",
      title: "Giftun Island snorkelling day",
      travelDate: "2027-03-14",
      startTime: "08:30",
      travellers: 2,
      total: "110.00",
      currency: "USD",
      paymentDueAt: kind === "awaiting" ? new Date(Date.UTC(2027, 2, 10, 12)) : null,
      trackUrl: `${site}/${locale}/track-booking`,
    });
  return [
    ["Booking confirmed", booking("confirmed")],
    ["Booking request received", booking("request")],
    ["Booking awaiting payment", booking("awaiting")],
    ["Booking cancelled", booking("cancelled")],
    ["Enquiry received", renderEnquiryReceived(locale, site)],
    [
      "Newsletter confirmation",
      renderNewsletterConfirm(locale, `${site}/${locale}/newsletter/confirm?token=sample`),
    ],
    ["Verify email address", renderVerifyEmail(locale, `${site}/api/auth/verify-email?token=sample`)],
    ["Reset password", renderResetPassword(locale, `${site}/${locale}/reset-password?token=sample`)],
    [
      "Support reply",
      renderSupportReply({
        locale,
        reference: "T-1042",
        subject: "Pickup time",
        url: `${site}/${locale}/customer/support`,
      }),
    ],
  ];
}

export default async function EmailsPage({ searchParams }: PageProps<"/dashboard/settings/emails">) {
  const { actor } = await requireStaff();
  if (
    !hasPermission(actor.permissions, "translation:view") &&
    !hasPermission(actor.permissions, "settings:manage")
  )
    return <NoAccess />;
  const sp = await searchParams;
  const l = str(sp.lang);
  const lang = isLocale(l) ? l : "en";
  const list = samples(lang);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Email templates"
        description="Every email customers receive, in each of the 7 languages, with sample details. The wording is part of the website code, so it is the same reviewed text everywhere; ask your developer for changes."
      />
      <nav aria-label="Language" className="flex flex-wrap gap-2">
        {locales.map((x) => (
          <Link
            key={x}
            href={`/dashboard/settings/emails${x === "en" ? "" : `?lang=${x}`}`}
            aria-current={x === lang ? "page" : undefined}
            className="rounded-full border border-grey-200 px-3 py-1 text-sm aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white"
          >
            {localeInfo[x].englishName}
          </Link>
        ))}
      </nav>
      <div className="grid gap-6 xl:grid-cols-2">
        {list.map(([name, mail]) => (
          <section
            key={name}
            className="flex flex-col gap-2 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
          >
            <h2 className="font-medium text-admin-900">{name}</h2>
            <p className="text-sm">
              <span className="text-grey-500">Subject: </span>
              <span lang={lang} dir={localeInfo[lang].dir}>
                {mail.subject}
              </span>
            </p>
            <iframe
              title={`${name} preview`}
              srcDoc={mail.html}
              sandbox=""
              className="h-[520px] w-full rounded-md border border-grey-200"
            />
          </section>
        ))}
      </div>
    </div>
  );
}

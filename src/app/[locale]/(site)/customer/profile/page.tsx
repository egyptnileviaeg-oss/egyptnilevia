import type { Metadata } from "next";
import { Suspense } from "react";
import { DownloadLink } from "@/components/customer/DownloadLink";
import { DeletionForm, ProfileForm } from "@/components/customer/PortalForms";
import { panel, PortalTitle } from "@/components/customer/portal-ui";
import { intlLocale } from "@/components/public/format";
import { Alert } from "@/components/ui/Feedback";
import { Skeleton } from "@/components/ui/States";
import { localeInfo, locales, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { countryOptions } from "@/lib/countries";
import { requireCustomer } from "@/server/modules/auth/session";
import { listMyTickets, readMyProfile } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.profile.title, robots: { index: false, follow: false } };
}

export default async function ProfilePage({ searchParams }: PageProps<"/[locale]/customer/profile">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.profile.title} intro={t.portal.profile.intro} />
      <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
        <Profile locale={locale} t={t} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Profile({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer/profile">["searchParams"];
}) {
  const sp = await searchParams;
  const { user } = await requireCustomer(locale, `/${locale}/customer/profile`);
  const [profile, tickets] = await Promise.all([readMyProfile(user.id), listMyTickets(user.id)]);
  if (!profile) return null;
  const p = t.portal.profile;
  const deletion = tickets.find((x) => x.kind === "DELETION" && x.status !== "CLOSED");
  return (
    <div className="flex flex-col gap-6">
      {sp.saved === "1" && <Alert tone="success">{p.saved}</Alert>}
      <ProfileForm
        locale={locale}
        t={p}
        sending={t.forms.sending}
        initial={{
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          country: profile.country,
          preferredLocale: profile.preferredLocale || locale,
        }}
        countries={countryOptions(intlLocale(locale))}
        languages={locales.map((code) => ({ code, name: localeInfo[code].nativeName }))}
      />

      <section aria-labelledby="your-data" className={panel}>
        <h2 id="your-data" className="text-lg font-semibold text-navy-900">
          {p.dataTitle}
        </h2>
        <p className="mt-2 text-grey-700">{p.exportBody}</p>
        <DownloadLink href="/api/account/export" label={p.exportButton} className="mt-4" />
      </section>

      <section aria-labelledby="delete-account" className={panel}>
        <h2 id="delete-account" className="text-lg font-semibold text-navy-900">
          {p.deleteTitle}
        </h2>
        <p className="mt-2 text-grey-700">{p.deleteBody}</p>
        {deletion ? (
          <p className="mt-4 text-sm font-medium text-charcoal-900">
            {interpolate(p.deletePending, { reference: deletion.reference })}
          </p>
        ) : (
          <DeletionForm locale={locale} t={p} sending={t.forms.sending} />
        )}
      </section>
    </div>
  );
}

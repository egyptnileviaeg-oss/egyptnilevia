import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { Skeleton, StatusPill } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { listMySessions } from "@/server/modules/auth/customer-auth";
import { requireCustomer } from "@/server/modules/auth/session";
import { revokeOthersAction, revokeSessionAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.customer.settingsTitle, robots: { index: false, follow: false } };
}

export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/customer/settings">) {
  const { locale, t } = await getMessages();
  return (
    <section className="bg-ivory-50 py-14 md:py-20">
      <div className="container-page max-w-3xl">
        <h1 className="text-display-md text-navy-900">{t.customer.settingsTitle}</h1>
        <p className="mt-3 text-grey-700">{t.customer.settingsIntro}</p>
        <Suspense fallback={<Skeleton className="mt-10 h-64 w-full" />}>
          <AccountDetails locale={locale} t={t} searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function AccountDetails({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer/settings">["searchParams"];
}) {
  const params = await searchParams;
  const { user, session } = await requireCustomer(locale, `/${locale}/customer/settings`);
  const sessions = await listMySessions(await headers(), session.token);
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
  const others = sessions.filter((s) => !s.current);
  return (
    <div className="mt-10 flex flex-col gap-8">
      {params.verified === "1" && !params.error && <Alert tone="success">{t.customer.verifiedNotice}</Alert>}
      {params.error && <Alert tone="error">{t.customer.verifyFailed}</Alert>}

      <div className="border border-grey-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-navy-900">{t.customer.profileTitle}</h2>
        <dl className="mt-5 grid gap-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-sm text-grey-500">{t.customer.nameLabel}</dt>
          <dd className="text-charcoal-900">{user.name}</dd>
          <dt className="text-sm text-grey-500">{t.customer.emailLabel}</dt>
          <dd className="flex flex-wrap items-center gap-2 text-charcoal-900">
            <bdi>{user.email}</bdi>
            {user.emailVerified && <StatusPill tone="success">{t.customer.emailVerified}</StatusPill>}
          </dd>
        </dl>
      </div>

      <div className="border border-grey-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-navy-900">{t.customer.sessionsTitle}</h2>
        <p className="mt-2 text-sm text-grey-500">{t.customer.sessionsIntro}</p>
        <ul className="mt-6 divide-y divide-grey-200 border-y border-grey-200">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium text-charcoal-900">
                  {s.device ? interpolate(t.customer.deviceOn, s.device) : t.customer.unknownDevice}
                  {s.current && (
                    <span className="ms-2 align-middle">
                      <StatusPill tone="info">{t.customer.thisDevice}</StatusPill>
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-grey-500">
                  {interpolate(t.customer.signedInAt, { date: date.format(s.createdAt) })} ·{" "}
                  {interpolate(t.customer.expiresAt, { date: date.format(s.expiresAt) })}
                </p>
              </div>
              <form action={revokeSessionAction}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="sessionId" value={s.id} />
                <input type="hidden" name="current" value={s.current ? "1" : "0"} />
                <Button type="submit" variant="secondary" size="sm">
                  {t.customer.revoke}
                </Button>
              </form>
            </li>
          ))}
        </ul>
        {others.length > 0 ? (
          <form action={revokeOthersAction} className="mt-6">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="ghost" size="sm">
              {t.customer.revokeOthers}
            </Button>
          </form>
        ) : (
          <p className="mt-6 text-sm text-grey-500">{t.customer.noOtherSessions}</p>
        )}
      </div>
    </div>
  );
}

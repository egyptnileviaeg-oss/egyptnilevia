import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { PasswordForm, TwoFactorForm } from "@/components/customer/PortalForms";
import { panel, PortalTitle } from "@/components/customer/portal-ui";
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
  return { title: t.portal.security.title, robots: { index: false, follow: false } };
}

export default async function SecurityPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.security.title} intro={t.portal.security.intro} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Security locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Security({ locale, t }: { locale: Locale; t: Messages }) {
  const { user, session } = await requireCustomer(locale, `/${locale}/customer/settings`);
  const sessions = await listMySessions(await headers(), session.token);
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
  const others = sessions.filter((s) => !s.current);
  const sec = t.portal.security;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="password" className={panel}>
        <h2 id="password" className="text-lg font-semibold text-navy-900">
          {sec.passwordTitle}
        </h2>
        <PasswordForm locale={locale} t={sec} sending={t.forms.sending} />
      </section>

      <section aria-labelledby="two-factor" className={panel}>
        <h2 id="two-factor" className="flex flex-wrap items-center gap-3 text-lg font-semibold text-navy-900">
          {sec.twoFactorTitle}
          {user.twoFactorEnabled && <StatusPill tone="success">{sec.on}</StatusPill>}
        </h2>
        <p className="mt-2 text-grey-700">{user.twoFactorEnabled ? sec.twoFactorOn : sec.twoFactorOff}</p>
        <TwoFactorForm locale={locale} t={sec} sending={t.forms.sending} enabled={user.twoFactorEnabled} />
      </section>

      <section aria-labelledby="sessions" className={panel}>
        <h2 id="sessions" className="text-lg font-semibold text-navy-900">
          {t.customer.sessionsTitle}
        </h2>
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
      </section>
    </div>
  );
}

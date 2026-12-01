import { Suspense } from "react";
import { PortalNav } from "@/components/customer/PortalNav";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getSession } from "@/server/modules/auth/session";
import { unreadCount } from "@/server/modules/customer/notifications";

/** Customer portal frame (Phase 5). Each page checks the session itself; this only draws the navigation. */
export default async function CustomerLayout({ children }: LayoutProps<"/[locale]/customer">) {
  const { locale, t } = await getMessages();
  return (
    <div className="bg-ivory-50">
      <div className="container-page grid gap-8 py-10 md:py-14 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <Suspense fallback={<Nav locale={locale} t={t} unread={0} />}>
          <NavWithCount locale={locale} t={t} />
        </Suspense>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

async function NavWithCount({ locale, t }: { locale: Locale; t: Messages }) {
  const s = await getSession();
  const unread = s?.user.kind === "CUSTOMER" ? await unreadCount(s.user.id) : 0;
  return <Nav locale={locale} t={t} unread={unread} />;
}

function Nav({ locale, t, unread }: { locale: Locale; t: Messages; unread: number }) {
  const n = t.portal.nav;
  const base = `/${locale}/customer`;
  return (
    <PortalNav
      label={t.portal.navLabel}
      unreadTemplate={t.portal.unreadBadge}
      items={[
        { href: base, label: n.overview, exact: true },
        { href: `${base}/bookings`, label: n.bookings },
        { href: `${base}/payments`, label: n.payments },
        { href: `/${locale}/saved`, label: n.saved },
        { href: `${base}/reviews`, label: n.reviews },
        { href: `${base}/support`, label: n.support },
        { href: `${base}/notifications`, label: n.notifications, count: unread },
        { href: `${base}/profile`, label: n.profile },
        { href: `${base}/settings`, label: n.security },
      ]}
    />
  );
}

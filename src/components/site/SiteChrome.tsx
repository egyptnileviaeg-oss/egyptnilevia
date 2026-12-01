import { Suspense, type ReactNode } from "react";
import { ToastProvider } from "@/components/ui/Feedback";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getBanner, getCompany, getMenus } from "@/server/modules/public";
import { FOOTER_MENUS, footerTitle } from "./navigation";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader, type HeaderLabels } from "./SiteHeader";

/**
 * Public-site frame: skip link, header, main landmark, footer. Menus and company details come from the
 * database at request time; until they stream in, the header and footer render without links.
 */
export async function SiteChrome({
  children,
  overlayHeader = false,
}: {
  children: ReactNode;
  overlayHeader?: boolean;
}) {
  const { locale, t } = await getMessages();
  const labels = headerLabels(t);
  return (
    <ToastProvider dismissLabel={t.common.close}>
      <a
        href="#main-content"
        className="sr-only z-50 rounded-[2px] bg-white px-4 py-2 text-navy-900 focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t.common.skipToContent}
      </a>
      <Suspense fallback={<SiteHeader locale={locale} overlay={overlayHeader} links={[]} labels={labels} />}>
        <HeaderWithMenu locale={locale} overlay={overlayHeader} labels={labels} />
      </Suspense>
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Suspense
        fallback={<SiteFooter locale={locale} t={t} year={COPYRIGHT_YEAR} groups={[]} company={null} />}
      >
        <FooterWithMenus locale={locale} t={t} />
      </Suspense>
    </ToastProvider>
  );
}

async function HeaderWithMenu({
  locale,
  overlay,
  labels,
}: {
  locale: Locale;
  overlay: boolean;
  labels: HeaderLabels;
}) {
  const [menus, banner] = await Promise.all([getMenus(locale), getBanner(locale)]);
  return (
    <SiteHeader
      locale={locale}
      overlay={overlay}
      links={menus.header ?? []}
      labels={labels}
      banner={banner}
    />
  );
}

async function FooterWithMenus({ locale, t }: { locale: Locale; t: Messages }) {
  const [menus, company] = await Promise.all([getMenus(locale), getCompany(locale)]);
  const groups = FOOTER_MENUS.map((key) => ({ title: footerTitle(key, t), links: menus[key] ?? [] })).filter(
    (g) => g.links.length > 0,
  );
  return <SiteFooter locale={locale} t={t} year={COPYRIGHT_YEAR} groups={groups} company={company} />;
}

function headerLabels(t: Messages): HeaderLabels {
  return {
    navLabel: t.nav.label,
    home: t.nav.home,
    language: t.header.language,
    search: t.header.search,
    saved: t.header.saved,
    login: t.header.login,
    register: t.header.register,
    trackBooking: t.header.trackBooking,
    enquire: t.nav.enquire,
    openMenu: t.header.openMenu,
    closeMenu: t.header.closeMenu,
  };
}

/** Evaluated at build/revalidation time; avoids reading the clock during prerender. */
const COPYRIGHT_YEAR = Number(process.env.NEXT_PUBLIC_BUILD_YEAR ?? 2026);

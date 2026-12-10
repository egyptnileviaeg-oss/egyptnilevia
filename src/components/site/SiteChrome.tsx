import { Suspense, type ReactNode } from "react";
import { ToastProvider } from "@/components/ui/Feedback";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getBanner, getCompany, getDestinations, getGuideCards, getMegaMenu, getLogos, getMenus, getPaymentMethods } from "@/server/modules/public";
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
      <Suspense fallback={<SiteHeader locale={locale} overlay={overlayHeader} labels={labels} />}>
        <HeaderWithMenu locale={locale} overlay={overlayHeader} labels={labels} />
      </Suspense>
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Suspense
        fallback={<SiteFooter locale={locale} t={t} year={COPYRIGHT_YEAR} groups={[]} company={null} destinations={[]} guides={[]} />}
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
  const [featured, banner, logos] = await Promise.all([getMegaMenu(locale), getBanner(locale), getLogos()]);
  return <SiteHeader locale={locale} overlay={overlay} labels={labels} banner={banner} featured={featured} logo={logos.header} />;
}

async function FooterWithMenus({ locale, t }: { locale: Locale; t: Messages }) {
  const [menus, company, destinations, guides, payments, logos] = await Promise.all([
    getMenus(locale),
    getCompany(locale),
    getDestinations(locale),
    getGuideCards(locale),
    getPaymentMethods(locale),
    getLogos(),
  ]);
  const groups = FOOTER_MENUS.map((key) => ({ key, title: footerTitle(key, t), links: menus[key] ?? [] })).filter(
    (g) => g.links.length > 0,
  );
  return (
    <SiteFooter
      locale={locale}
      t={t}
      year={COPYRIGHT_YEAR}
      groups={groups}
      company={company}
      payments={payments.map((m) => m.code)}
      logo={logos.footer}
      destinations={destinations.slice(0, 6).map((d) => ({ href: `/${locale}/destinations/${d.slug}`, label: d.name }))}
      guides={guides.slice(0, 5).map((g) => ({ href: `/${locale}/travel-guide/${g.slug}`, label: g.title }))}
    />
  );
}

function headerLabels(t: Messages): HeaderLabels {
  return {
    navLabel: t.nav.label,
    home: t.nav.home,
    tours: t.nav.tours,
    destinations: t.nav.destinations,
    about: t.nav.about,
    contact: t.nav.contact,
    blog: t.lux.nav.blog,
    allTours: t.lux.nav.allTours,
    allExcursions: t.lux.nav.allExcursions,
    tailorMade: t.lux.nav.tailorMade,
    travelGuide: t.lux.nav.travelGuide,
    tourCalendar: t.lux.nav.tourCalendar,
    premiumTransfers: t.lux.nav.premiumTransfers,
    cruises: t.lux.nav.cruises,
    exploreTours: t.lux.nav.exploreTours,
    discoverEgypt: t.lux.nav.discoverEgypt,
    featured: t.lux.nav.featured,
    viewAllTours: t.lux.nav.viewAllTours,
    planTrip: t.lux.nav.planTrip,
    megaTitle: t.lux.nav.megaTitle,
    hints: {
      allTours: t.lux.nav.allToursHint,
      allExcursions: t.lux.nav.allExcursionsHint,
      tailorMade: t.lux.nav.tailorMadeHint,
      travelGuide: t.lux.nav.travelGuideHint,
      tourCalendar: t.lux.nav.tourCalendarHint,
      premiumTransfers: t.lux.nav.premiumTransfersHint,
      cruises: t.lux.nav.cruisesHint,
    },
    themes: {
      redSea: { label: t.footer.redSea, hint: t.footer.redSeaHint },
      deserts: { label: t.footer.deserts, hint: t.footer.desertsHint },
      nile: { label: t.footer.nile, hint: t.footer.nileHint },
      heritage: { label: t.footer.heritage, hint: t.footer.heritageHint },
    },
    from: t.lux.nav.from,
    language: t.header.language,
    search: t.header.search,
    saved: t.header.saved,
    login: t.header.login,
    register: t.header.register,
    trackBooking: t.header.trackBooking,
    openMenu: t.header.openMenu,
    closeMenu: t.header.closeMenu,
  };
}

/** Evaluated at build/revalidation time; avoids reading the clock during prerender. */
const COPYRIGHT_YEAR = Number(process.env.NEXT_PUBLIC_BUILD_YEAR ?? 2026);

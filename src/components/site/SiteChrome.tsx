import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/Feedback";
import { getMessages } from "@/i18n/dictionary";
import { mainNav } from "./navigation";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** Public-site frame: skip link, header, main landmark, footer. */
export async function SiteChrome({
  children,
  overlayHeader = false,
}: {
  children: ReactNode;
  overlayHeader?: boolean;
}) {
  const { locale, t } = await getMessages();
  return (
    <ToastProvider dismissLabel={t.common.close}>
      <a
        href="#main-content"
        className="sr-only z-50 rounded-[2px] bg-white px-4 py-2 text-navy-900 focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t.common.skipToContent}
      </a>
      <SiteHeader
        locale={locale}
        overlay={overlayHeader}
        links={mainNav(locale, t)}
        labels={{
          navLabel: t.nav.label,
          home: t.nav.home,
          language: t.header.language,
          currency: t.header.currency,
          currencyNote: t.common.estimateNote,
          search: t.header.search,
          saved: t.header.saved,
          login: t.header.login,
          register: t.header.register,
          trackBooking: t.header.trackBooking,
          openMenu: t.header.openMenu,
          closeMenu: t.header.closeMenu,
        }}
      />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter locale={locale} t={t} year={COPYRIGHT_YEAR} />
    </ToastProvider>
  );
}

/** Evaluated at build/revalidation time; avoids reading the clock during prerender. */
const COPYRIGHT_YEAR = Number(process.env.NEXT_PUBLIC_BUILD_YEAR ?? 2026);

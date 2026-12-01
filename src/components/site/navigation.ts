import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";

/**
 * Phase 1: navigation is a typed config. In Phase 3 these menus are loaded from `NavigationMenu`
 * records so staff can edit them in the dashboard (FEATURES.md §1). Routes match ARCHITECTURE.md §4.
 */
export type NavLink = { href: string; label: string };

export function mainNav(locale: Locale, t: Messages): NavLink[] {
  const p = `/${locale}`;
  return [
    { href: p, label: t.nav.home },
    { href: `${p}/tours`, label: t.nav.tours },
    { href: `${p}/excursions`, label: t.nav.excursions },
    { href: `${p}/destinations`, label: t.nav.destinations },
    { href: `${p}/tailor-made-tours`, label: t.nav.tailorMade },
    { href: `${p}/travel-guide`, label: t.nav.travelGuide },
    { href: `${p}/about`, label: t.nav.about },
    { href: `${p}/contact`, label: t.nav.contact },
  ];
}

export function footerNav(locale: Locale, t: Messages): { title: string; links: NavLink[] }[] {
  const p = `/${locale}`;
  return [
    {
      title: t.footer.explore,
      links: [
        { href: `${p}/tours`, label: t.nav.tours },
        { href: `${p}/excursions`, label: t.nav.excursions },
        { href: `${p}/destinations`, label: t.nav.destinations },
        { href: `${p}/tailor-made-tours`, label: t.nav.tailorMade },
        { href: `${p}/travel-guide`, label: t.nav.travelGuide },
      ],
    },
    {
      title: t.footer.company,
      links: [
        { href: `${p}/about`, label: t.footer.ourStory },
        { href: `${p}/contact`, label: t.footer.contact },
        { href: `${p}/heritage`, label: t.footer.heritage },
        { href: `${p}/the-nile`, label: t.footer.nile },
        { href: `${p}/deserts`, label: t.footer.deserts },
        { href: `${p}/red-sea`, label: t.footer.redSea },
      ],
    },
    {
      title: t.footer.support,
      links: [
        { href: `${p}/how-to-pay`, label: t.footer.howToPay },
        { href: `${p}/track-booking`, label: t.footer.trackBooking },
        { href: `${p}/saved`, label: t.footer.saved },
        { href: `${p}/leave-a-review`, label: t.footer.leaveReview },
        { href: `${p}/search`, label: t.footer.findExperience },
        { href: `${p}/faq`, label: t.footer.faq },
      ],
    },
    {
      title: t.footer.legal,
      links: [
        { href: `${p}/legal/privacy-policy`, label: t.footer.privacy },
        { href: `${p}/legal/terms-of-service`, label: t.footer.terms },
        { href: `${p}/legal/cookie-policy`, label: t.footer.cookies },
        { href: `${p}/legal/disclaimer`, label: t.footer.disclaimer },
        { href: `${p}/legal/refunds-and-cancellation`, label: t.footer.refunds },
      ],
    },
  ];
}

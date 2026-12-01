import type { Messages } from "@/i18n/messages/en";
import type { BannerView, NavLink } from "@/server/modules/public";

/**
 * Menus are `NavigationMenu` records (seeded from the Phase 1 config, edited in the dashboard).
 * The footer group headings stay in the UI catalog, keyed by menu.
 */
export type { BannerView, NavLink };

export const FOOTER_MENUS = ["footer_explore", "footer_company", "footer_support", "footer_legal"] as const;

export function footerTitle(key: (typeof FOOTER_MENUS)[number], t: Messages): string {
  return {
    footer_explore: t.footer.explore,
    footer_company: t.footer.company,
    footer_support: t.footer.support,
    footer_legal: t.footer.legal,
  }[key];
}

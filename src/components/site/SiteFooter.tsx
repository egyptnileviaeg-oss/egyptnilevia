import type { ReactElement } from "react";
import Link from "next/link";
import { Globe } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { CustomLogo } from "@/components/brand/CustomLogo";
import type { LogoSlotView } from "@/server/modules/cms/brand";
import { LanguageMenu } from "./HeaderControls";
import { PaymentMarks } from "./PaymentMarks";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import type { CompanyInfo, NavLink } from "@/server/modules/public";

/**
 * Deep-navy footer (D-064): brand and contact, Quick Links and support (dashboard menus), Tours, the
 * published destinations and city guides, then legal links. Contact details and social links appear
 * only once configured: no placeholder accounts or addresses.
 */
export function SiteFooter({
  locale,
  t,
  groups,
  company,
  destinations,
  guides,
  payments = [],
  logo = null,
}: {
  locale: Locale;
  t: Messages;
  year: number;
  groups: { key?: string; title: string; links: NavLink[] }[];
  company: CompanyInfo | null;
  destinations: NavLink[];
  guides: NavLink[];
  payments?: string[];
  logo?: LogoSlotView | null;
}) {
  const base = `/${locale}`;
  const menu = (key: string) => groups.find((g) => g.key === key)?.links ?? [];
  const columns: { title: string; links: NavLink[]; more?: NavLink }[] = [
    {
      title: t.lux.footer.quickLinks,
      links: [{ href: base, label: t.nav.home }, ...menu("footer_company"), { href: `${base}/blog`, label: t.lux.nav.blog }, { href: `${base}/facts`, label: t.footer.facts }],
    },
    {
      title: t.lux.footer.tours,
      links: [
        { href: `${base}/tours`, label: t.lux.nav.allTours },
        { href: `${base}/excursions`, label: t.lux.nav.allExcursions },
        { href: `${base}/tailor-made-tours`, label: t.lux.nav.tailorMade },
        // The header only renders this link once its Tours menu is open, so crawlers need it here (D-079).
        { href: `${base}/premium-transfers`, label: t.lux.nav.premiumTransfers },
        { href: `${base}/tour-calendar`, label: t.lux.nav.tourCalendar },
      ],
    },
    { title: t.lux.footer.destinations, links: destinations, more: { href: `${base}/destinations`, label: t.lux.footer.moreDestinations } },
    { title: t.lux.footer.guides, links: guides, more: { href: `${base}/travel-guide`, label: t.lux.footer.moreGuides } },
  ];
  const support = menu("footer_support");
  const legal = menu("footer_legal");
  return (
    <footer className="relative mt-auto overflow-hidden bg-navy-950 text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
      <div className="footer-main container-page grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,3.2fr)] lg:gap-16 lg:py-20">
        <div className="flex flex-col items-start gap-5">
          <Link
            href={base}
            aria-label={`Egypt Nilevia — ${t.nav.home}`}
            className="rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <CustomLogo logo={logo}>
              <Logo variant="full-reversed" height={150} alt="" />
            </CustomLogo>
          </Link>
          <p className="max-w-xs font-display text-xl text-white/85 italic">{t.lux.footer.tagline}</p>
          {company && <FooterContact company={company} t={t} />}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          {columns
            .filter((c) => c.links.length > 0)
            .map((g) => (
              <nav key={g.title} aria-label={g.title}>
                <h2 className="mb-5 text-[0.72rem] font-semibold tracking-[0.2em] text-gold-500 uppercase rtl:tracking-normal">{g.title}</h2>
                <ul className="space-y-2.5 text-sm">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-white/75 transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                  {g.more && (
                    <li>
                      <Link href={g.more.href} className="text-white/55 underline-offset-4 transition-colors hover:text-white hover:underline">
                        {g.more.label} →
                      </Link>
                    </li>
                  )}
                </ul>
              </nav>
            ))}
        </div>
      </div>
      {support.length > 0 && (
        <div className="footer-main container-page">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 py-5 text-xs text-white/60">
            {support.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="footer-main">
        <PaymentMarks codes={payments} title={t.footer.acceptedPayments} />
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-white/60 md:flex-row md:items-center md:justify-between">
          <p>
            {t.footer.rightsLine} {t.footer.developedBy}{" "}
            <a href="https://www.cyberoco.tech" target="_blank" rel="noopener" className="font-medium text-white/85 underline-offset-4 hover:text-white hover:underline">
              CYBEROCO<span className="sr-only"> ({t.footer.newTab})</span>
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Google's documented deeplink for adding a site to a reader's favorite sources (D-071). */}
            <a
              href={`https://www.google.com/preferences/favorites?q=${new URL(process.env.APP_URL ?? "https://egyptnilevia.com").hostname.replace(/^www\./, "")}`}
              target="_blank"
              rel="noopener"
              className="hover:text-white hover:underline underline-offset-4"
            >
              {t.footer.googleFavorites}
              <span className="sr-only"> ({t.footer.newTab})</span>
            </a>
            {legal.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-white">
                {l.label}
              </Link>
            ))}
            <LanguageMenu locale={locale} label={t.header.language} tone="dark" />
            <p className="flex items-center gap-2">
              <span className="sr-only">{t.footer.currency}: </span>
              <span className="text-white/75">{t.footer.currencyUsd}</span>
            </p>
            <Link href={`${base}/legal/cookie-preferences`} className="hover:text-white">
              {t.footer.cookiePreferences}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterContact({ company, t }: { company: CompanyInfo; t: Messages }) {
  // Contact details live on the Contact page; the footer shows only the licence and social links.
  const lines = [
    company.licence && { key: "licence", node: <span>{company.licence}</span> },
  ].filter((x): x is { key: string; node: ReactElement } => typeof x === "object" && x !== null);
  if (lines.length === 0 && company.social.length === 0) return null;
  return (
    <div className="space-y-3 text-sm text-ivory-50/80">
      {lines.length > 0 && (
        <address className="space-y-1.5 not-italic">
          {lines.map((l) => (
            <p key={l.key}>{l.node}</p>
          ))}
        </address>
      )}
      {company.social.length > 0 && (
        <ul className="flex flex-wrap gap-3" aria-label={t.footer.social}>
          {company.social.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                rel="noopener noreferrer"
                aria-label={s.platform}
                title={s.platform}
                className="flex size-10 items-center justify-center rounded-full border border-white/20 text-white/85 capitalize transition-colors hover:border-gold-500 hover:text-gold-400"
              >
                <SocialIcon platform={s.platform} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const SOCIAL_PATHS: Record<string, string> = {
  facebook: "M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v7h4v-7H16l.5-4h-3V8.8c0-.5.3-.8.5-.8Z",
  instagram:
    "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-1.5h.01",
  youtube:
    "M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z",
  tiktok: "M16 3c.4 2.3 1.9 3.8 4 4v3.2a7.3 7.3 0 0 1-4-1.3V15a6 6 0 1 1-6-6v3.3A2.7 2.7 0 1 0 12.7 15V3H16Z",
  linkedin:
    "M4 9h3.5v11H4V9Zm1.8-5.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM10 9h3.3v1.6c.5-.9 1.7-1.9 3.5-1.9 3.6 0 4.2 2.3 4.2 5.4V20h-3.5v-5.2c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V20H10V9Z",
  x: "M4 4h4.5l4 5.6L17.2 4H20l-6.2 7.3L20.5 20H16l-4.4-6-5.1 6H3.7l6.6-7.7L4 4Z",
  twitter: "M4 4h4.5l4 5.6L17.2 4H20l-6.2 7.3L20.5 20H16l-4.4-6-5.1 6H3.7l6.6-7.7L4 4Z",
};

/** Brand marks for the configured social accounts; an unknown platform falls back to a globe. */
export function SocialIcon({ platform }: { platform: string }) {
  const d = SOCIAL_PATHS[platform.toLowerCase()];
  if (!d) return <Globe aria-hidden className="size-4" />;
  const stroke = platform.toLowerCase() === "instagram";
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4"
      fill={stroke ? "none" : "currentColor"}
      stroke={stroke ? "currentColor" : "none"}
      strokeWidth={stroke ? 1.8 : 0}
      strokeLinecap="round"
    >
      <path d={d} />
    </svg>
  );
}

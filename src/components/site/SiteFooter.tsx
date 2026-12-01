import type { ReactElement } from "react";
import Link from "next/link";
import { Globe } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LanguageMenu } from "./HeaderControls";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import type { CompanyInfo, NavLink } from "@/server/modules/public";

/**
 * Site footer. Link groups are `NavigationMenu` records. Contact details and social links appear only
 * once they are configured (`CompanySetting`, `SocialLink`): no placeholder accounts or addresses.
 */
export function SiteFooter({
  locale,
  t,
  year,
  groups,
  company,
}: {
  locale: Locale;
  t: Messages;
  year: number;
  groups: { title: string; links: NavLink[] }[];
  company: CompanyInfo | null;
}) {
  return (
    <footer className="mt-auto bg-navy-950 text-ivory-50">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,3fr)] lg:gap-16 lg:py-20">
        <div className="flex flex-col items-start gap-5">
          <Link
            href={`/${locale}`}
            aria-label={`Egypt Nilevia — ${t.nav.home}`}
            className="rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Logo variant="full-reversed" height={112} alt="" />
          </Link>
          <p className="max-w-xs text-sm text-ivory-50/75">{t.footer.tagline}</p>
          {company && <FooterContact company={company} t={t} />}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          {groups.map((g) => (
            <nav key={g.title} aria-label={g.title}>
              <h2 className="eyebrow mb-4 text-ivory-50/60">{g.title}</h2>
              <ul className="space-y-2.5 text-sm">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-ivory-50/90 underline-offset-4 transition-colors hover:text-white hover:underline"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-ivory-50/65 md:flex-row md:items-center md:justify-between">
          <p>{interpolate(t.footer.rights, { year })}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <LanguageMenu locale={locale} label={t.header.language} tone="dark" />
            <p className="flex items-center gap-2">
              <span className="sr-only">{t.footer.currency}: </span>
              <span aria-hidden className="tracking-[0.2em] text-ivory-50/50 uppercase rtl:tracking-normal">
                {t.footer.currency}
              </span>
              <span className="text-ivory-50/85">{t.footer.currencyUsd}</span>
            </p>
            <Link
              href={`/${locale}/legal/cookie-policy`}
              className="underline-offset-4 hover:text-white hover:underline"
            >
              {t.footer.cookiePreferences}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterContact({ company, t }: { company: CompanyInfo; t: Messages }) {
  const lines = [
    company.address && {
      key: "address",
      node: <span className="whitespace-pre-line">{company.address}</span>,
    },
    company.phone && {
      key: "phone",
      node: (
        <a
          href={`tel:${company.phone.replace(/[^+\d]/g, "")}`}
          className="hover:text-white hover:underline"
          dir="ltr"
        >
          {company.phone}
        </a>
      ),
    },
    company.email && {
      key: "email",
      node: (
        <a href={`mailto:${company.email}`} className="hover:text-white hover:underline">
          {company.email}
        </a>
      ),
    },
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
                className="flex size-10 items-center justify-center border border-white/20 text-ivory-50/85 capitalize transition-colors hover:border-white hover:text-white"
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
function SocialIcon({ platform }: { platform: string }) {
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

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { footerNav } from "./navigation";

/**
 * Site footer. Social links and company contact details are intentionally not rendered until they are
 * configured (Phase 3, `SocialLink` / `CompanySetting`) — no placeholder accounts or addresses.
 */
export function SiteFooter({ locale, t, year }: { locale: Locale; t: Messages; year: number }) {
  const groups = footerNav(locale, t);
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
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-ivory-50/65 sm:flex-row sm:items-center sm:justify-between">
          <p>{interpolate(t.footer.rights, { year })}</p>
          <Link
            href={`/${locale}/legal/cookie-policy`}
            className="underline-offset-4 hover:text-white hover:underline"
          >
            {t.footer.cookiePreferences}
          </Link>
        </div>
      </div>
    </footer>
  );
}

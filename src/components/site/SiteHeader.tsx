"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Menu as MenuIcon, Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Drawer } from "@/components/ui/Overlay";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { LanguageMenu } from "./HeaderControls";
import type { BannerView, NavLink } from "./navigation";

export type HeaderLabels = {
  navLabel: string;
  home: string;
  language: string;
  search: string;
  saved: string;
  login: string;
  register: string;
  trackBooking: string;
  enquire: string;
  openMenu: string;
  closeMenu: string;
};

/**
 * Sticky site header. On pages with a dark hero (`overlay`) it starts transparent with the reversed
 * logo and turns solid after 24px of scroll. The header logo uses the wordmark portion of the
 * supplied artwork so the name stays legible at header size (DECISIONS D-022).
 */
export function SiteHeader({
  locale,
  links,
  labels,
  overlay = false,
  banner = null,
}: {
  locale: Locale;
  links: NavLink[];
  labels: HeaderLabels;
  overlay?: boolean;
  banner?: BannerView | null;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const transparent = overlay && !scrolled && !menuOpen;
  const tone = transparent ? "dark" : "light";
  const isActive = (href: string) => (href === `/${locale}` ? pathname === href : pathname.startsWith(href));
  const iconLink = cn(
    "flex size-10 items-center justify-center rounded-[4px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500",
    transparent ? "text-ivory-50 hover:bg-white/10" : "text-navy-900 hover:bg-grey-100",
  );

  return (
    <header
      className={cn(
        "top-0 z-40 w-full transition-[background-color,box-shadow,border-color] duration-300 ease-[var(--ease-brand)]",
        overlay ? "fixed" : "sticky",
        transparent
          ? // A soft scrim keeps the light header text readable over any hero photograph, bright sand included.
            "border-b border-ivory-50/15 bg-transparent bg-gradient-to-b from-[rgba(14,10,6,0.55)] to-transparent"
          : "border-b border-grey-200 bg-white/95 backdrop-blur-sm",
      )}
    >
      {banner && (
        <p className="bg-navy-900 px-4 py-2 text-center text-sm text-ivory-50">
          {banner.text}
          {banner.href && banner.linkLabel && (
            <>
              {" "}
              <a href={banner.href} className="font-medium underline underline-offset-2">
                {banner.linkLabel}
              </a>
            </>
          )}
        </p>
      )}
      <div className="container-page flex h-18 items-center gap-6 lg:h-22">
        <Link
          href={`/${locale}`}
          className="shrink-0 rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Egypt Nilevia — ${labels.home}`}
        >
          <Logo
            variant={transparent ? "wordmark-reversed" : "wordmark-color"}
            height={36}
            alt=""
            priority
            className="lg:!h-10"
          />
        </Link>

        <nav aria-label={labels.navLabel} className="hidden flex-1 justify-center xl:flex">
          <ul className="flex items-center gap-5 2xl:gap-7">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "relative py-2 text-[0.72rem] font-medium tracking-[0.1em] whitespace-nowrap uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 2xl:text-[0.78rem]",
                    "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:scale-x-0 after:bg-current after:transition-transform hover:after:scale-x-100 aria-[current=page]:after:scale-x-100",
                    "rtl:text-sm rtl:tracking-normal rtl:normal-case",
                    transparent ? "text-ivory-50" : "text-navy-900",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-0.5 xl:ms-0">
          <Link href={`/${locale}/search`} className={iconLink} aria-label={labels.search}>
            <Search aria-hidden className="size-[1.15rem]" />
          </Link>
          <Link
            href={`/${locale}/saved`}
            className={cn(iconLink, "hidden sm:flex")}
            aria-label={labels.saved}
          >
            <Heart aria-hidden className="size-[1.15rem]" />
          </Link>
          <div className="hidden md:flex">
            <LanguageMenu locale={locale} label={labels.language} tone={tone} />
          </div>
          <Link
            href={`/${locale}/login`}
            className={cn(iconLink, "hidden md:flex")}
            aria-label={labels.login}
          >
            <UserRound aria-hidden className="size-[1.15rem]" />
          </Link>
          <Link
            href={`/${locale}/contact`}
            className={cn(
              "ms-3 hidden items-center border px-5 py-2.5 text-[0.68rem] font-medium tracking-[0.22em] whitespace-nowrap uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:inline-flex rtl:tracking-normal",
              transparent
                ? "border-ivory-50/70 text-ivory-50 hover:bg-ivory-50 hover:text-navy-950"
                : "border-navy-900 text-navy-900 hover:bg-navy-900 hover:text-ivory-50",
            )}
          >
            {labels.enquire}
          </Link>
          <button
            type="button"
            className={cn(iconLink, "xl:hidden")}
            aria-label={labels.openMenu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon aria-hidden className="size-5" />
          </button>
        </div>
      </div>

      <Drawer
        isOpen={menuOpen}
        onOpenChange={setMenuOpen}
        title={labels.navLabel}
        hideTitle
        closeLabel={labels.closeMenu}
      >
        <nav aria-label={labels.navLabel}>
          <ul className="flex flex-col">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className="block border-b border-grey-200 py-3.5 font-display text-2xl text-navy-900 aria-[current=page]:text-blue-600"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 flex flex-col gap-3 text-sm">
          <Link
            href={`/${locale}/login`}
            onClick={() => setMenuOpen(false)}
            className="font-medium text-navy-900 underline-offset-4 hover:underline"
          >
            {labels.login}
          </Link>
          <Link
            href={`/${locale}/register`}
            onClick={() => setMenuOpen(false)}
            className="font-medium text-navy-900 underline-offset-4 hover:underline"
          >
            {labels.register}
          </Link>
          <Link
            href={`/${locale}/track-booking`}
            onClick={() => setMenuOpen(false)}
            className="font-medium text-navy-900 underline-offset-4 hover:underline"
          >
            {labels.trackBooking}
          </Link>
          <Link
            href={`/${locale}/saved`}
            onClick={() => setMenuOpen(false)}
            className="font-medium text-navy-900 underline-offset-4 hover:underline"
          >
            {labels.saved}
          </Link>
        </div>
        <div className="mt-8 flex items-center gap-2 border-t border-grey-200 pt-6 md:hidden">
          <LanguageMenu locale={locale} label={labels.language} tone="light" />
        </div>
      </Drawer>
    </header>
  );
}

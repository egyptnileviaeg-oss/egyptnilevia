"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Compass,
  Landmark,
  Mountain,
  Sailboat,
  Ship,
  Waves as WavesIcon,
  Heart,
  Map as MapIcon,
  Menu as MenuIcon,
  PenTool,
  Car,
  Search,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { CustomLogo } from "@/components/brand/CustomLogo";
import type { LogoSlotView } from "@/server/modules/cms/brand";
import { money } from "@/components/public/format";
import { Drawer } from "@/components/ui/Overlay";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { photoAt, photoSrcSet } from "@/lib/photo";
import type { MegaMenuItem } from "@/server/modules/public";
import { LanguageMenu } from "./HeaderControls";
import type { BannerView } from "./navigation";

export type HeaderLabels = {
  navLabel: string;
  home: string;
  tours: string;
  destinations: string;
  about: string;
  contact: string;
  blog: string;
  allTours: string;
  allExcursions: string;
  tailorMade: string;
  travelGuide: string;
  tourCalendar: string;
  premiumTransfers: string;
  cruises: string;
  exploreTours: string;
  discoverEgypt: string;
  featured: string;
  viewAllTours: string;
  planTrip: string;
  megaTitle: string;
  hints: Record<"allTours" | "allExcursions" | "tailorMade" | "travelGuide" | "tourCalendar" | "premiumTransfers" | "cruises", string>;
  themes: Record<"redSea" | "deserts" | "nile" | "heritage", { label: string; hint: string }>;
  from: string;
  language: string;
  search: string;
  saved: string;
  login: string;
  register: string;
  trackBooking: string;
  openMenu: string;
  closeMenu: string;
};

const HERO_PAGES =
  /^\/[a-z]{2}\/(tours|excursions|tailor-made-tours|red-sea|deserts|the-nile|heritage|tour-calendar|about|contact|premium-transfers|travel-guide(\/[^/]+)?|destinations\/[^/]+)\/?$/;

/**
 * Compact luxury header (D-064): six primary links, a desktop-only Tours mega menu whose featured
 * experiences are chosen in the dashboard, and a slide-out drawer with a Tours accordion on smaller
 * screens. Over a dark hero (`overlay`) it starts transparent and turns white after 24px.
 */
export function SiteHeader({
  locale,
  labels,
  overlay: overlayProp = false,
  banner = null,
  featured = [],
  logo = null,
}: {
  locale: Locale;
  labels: HeaderLabels;
  overlay?: boolean;
  banner?: BannerView | null;
  featured?: MegaMenuItem[];
  logo?: LogoSlotView | null;
}) {
  const pathname = usePathname();
  // Pages that open on a full-width photo: the header floats over it like on the homepage.
  const overlay = overlayProp || HERO_PAGES.test(pathname);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The menu belongs to the page it was opened on, so it closes by itself on navigation.
  const [megaPath, setMegaPath] = useState<string | null>(null);
  const megaOpen = megaPath === pathname;
  const setMegaOpen = (v: boolean | ((open: boolean) => boolean)) =>
    setMegaPath((cur) => ((typeof v === "function" ? v(cur === pathname) : v) ? pathname : null));
  const closeTimer = useRef<number | null>(null);
  const megaButton = useRef<HTMLButtonElement>(null);
  const base = `/${locale}`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mega menu with Escape.
  useEffect(() => {
    if (!megaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaPath(null);
        megaButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen]);

  const hoverOpenedAt = useRef(0);
  const openMega = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    hoverOpenedAt.current = Date.now();
    setMegaPath(pathname);
  }, [pathname]);
  const closeMegaSoon = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMegaPath(null), 160);
  }, []);

  // Featured column (D-069): at most four compact rows, so the menu always fits the screen.
  const shownFeatured = featured.slice(0, 4);
  const hasFeatured = shownFeatured.length > 0;
  const transparent = overlay && !scrolled && !menuOpen && !megaOpen;
  const tone = transparent ? "dark" : "light";
  // Once the visitor scrolls (or opens a menu) the floating header turns white, like on every other page.
  const onDark = transparent;

  const tourLinks = [
    { href: `${base}/tours`, label: labels.allTours, hint: labels.hints.allTours, icon: Compass },
    { href: `${base}/excursions`, label: labels.allExcursions, hint: labels.hints.allExcursions, icon: MapIcon },
    { href: `${base}/nile-cruises`, label: labels.cruises, hint: labels.hints.cruises, icon: Ship },
    { href: `${base}/tailor-made-tours`, label: labels.tailorMade, hint: labels.hints.tailorMade, icon: PenTool },
    { href: `${base}/premium-transfers`, label: labels.premiumTransfers, hint: labels.hints.premiumTransfers, icon: Car },
  ];
  const discoverLinks = [
    { href: `${base}/red-sea`, label: labels.themes.redSea.label, hint: labels.themes.redSea.hint, icon: WavesIcon },
    { href: `${base}/deserts`, label: labels.themes.deserts.label, hint: labels.themes.deserts.hint, icon: Mountain },
    { href: `${base}/the-nile`, label: labels.themes.nile.label, hint: labels.themes.nile.hint, icon: Sailboat },
    { href: `${base}/heritage`, label: labels.themes.heritage.label, hint: labels.themes.heritage.hint, icon: Landmark },
    { href: `${base}/travel-guide`, label: labels.travelGuide, hint: labels.hints.travelGuide, icon: BookOpen },
    { href: `${base}/tour-calendar`, label: labels.tourCalendar, hint: labels.hints.tourCalendar, icon: CalendarDays },
  ];
  const primary = [
    { href: base, label: labels.home },
    { href: `${base}/nile-cruises`, label: labels.cruises },
    { href: `${base}/destinations`, label: labels.destinations },
    { href: `${base}/about`, label: labels.about },
    { href: `${base}/contact`, label: labels.contact },
    { href: `${base}/blog`, label: labels.blog },
  ];
  const toursActive = ["/tours", "/excursions", "/tailor-made-tours", "/travel-guide", "/tour-calendar"].some((p) =>
    pathname.startsWith(`${base}${p}`),
  );
  const isActive = (href: string) => (href === base ? pathname === href : pathname.startsWith(href));
  const navText = cn(
    "relative inline-flex items-center gap-1 py-2 text-[0.8rem] font-medium tracking-[0.06em] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rtl:tracking-normal",
    "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:scale-x-0 after:bg-gold-500 after:transition-transform hover:after:scale-x-100 aria-[current=page]:after:scale-x-100",
    onDark ? "text-white/90 hover:text-white" : "text-navy-900 hover:text-teal-600",
  );
  const iconLink = cn(
    "flex size-10 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-teal-600",
    onDark ? "text-white hover:bg-white/10" : "text-navy-900 hover:bg-grey-100",
  );
  const nav = [primary[0]!, { href: "#tours", label: labels.tours }, ...primary.slice(1)];

  return (
    <header
      className={cn(
        "top-0 z-40 w-full transition-[background-color,box-shadow,border-color] duration-300 ease-[var(--ease-brand)]",
        overlay ? "fixed" : "sticky",
        transparent
          ? "border-b border-white/10 bg-gradient-to-b from-[rgba(7,27,48,0.6)] to-transparent"
          : "border-b border-grey-200 bg-white/95 backdrop-blur-md",
      )}
    >
      {banner && (
        <p className="bg-navy-900 px-4 py-2 text-center text-sm text-white">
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
      <div className="container-page flex h-18 items-center gap-6 lg:h-20">
        <Link
          href={base}
          className="shrink-0 rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          aria-label={`Egypt Nilevia — ${labels.home}`}
        >
          <CustomLogo logo={logo} priority>
            <Logo variant={onDark ? "wordmark-reversed" : "wordmark-dark"} height={34} alt="" priority className="lg:!h-9" />
          </CustomLogo>
        </Link>

        <nav aria-label={labels.navLabel} className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center gap-4 xl:gap-6 min-[1366px]:gap-9">
            {nav.map((l) =>
              l.href === "#tours" ? (
                <li key="tours" onMouseEnter={openMega} onMouseLeave={closeMegaSoon}>
                  <button
                    ref={megaButton}
                    type="button"
                    aria-expanded={megaOpen}
                    aria-controls="tours-mega-menu"
                    aria-current={toursActive ? "page" : undefined}
                    // A click right after the hover opened the menu keeps it open instead of closing it.
                    onClick={() => setMegaOpen((v) => !v || Date.now() - hoverOpenedAt.current < 600)}
                    className={navText}
                  >
                    {labels.tours}
                    <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", megaOpen && "rotate-180")} />
                  </button>
                </li>
              ) : (
                <li key={l.href}>
                  <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className={navText}>
                    {l.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-0.5 lg:ms-0">
          <Link href={`${base}/search`} className={iconLink} aria-label={labels.search}>
            <Search aria-hidden className="size-[1.1rem]" />
          </Link>
          <Link href={`${base}/saved`} className={cn(iconLink, "hidden xl:flex")} aria-label={labels.saved}>
            <Heart aria-hidden className="size-[1.1rem]" />
          </Link>
          <div className="flex">
            <LanguageMenu locale={locale} label={labels.language} tone={tone} />
          </div>
          <Link href={`${base}/login`} className={cn(iconLink, "hidden md:flex")} aria-label={labels.login}>
            <UserRound aria-hidden className="size-[1.1rem]" />
          </Link>
          <Link
            href={`${base}/tailor-made-tours`}
            className="ms-3 hidden items-center rounded-full bg-gold-500 px-5 py-2.5 text-[0.78rem] font-medium tracking-[0.04em] whitespace-nowrap text-navy-950 transition-colors outline-none hover:bg-gold-400 focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:inline-flex lg:hidden min-[1200px]:inline-flex"
          >
            {labels.planTrip}
          </Link>
          <button
            type="button"
            className={cn(iconLink, "lg:hidden")}
            aria-label={labels.openMenu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon aria-hidden className="size-5" />
          </button>
        </div>
      </div>

      {/* Desktop-only mega menu. */}
      {megaOpen && (
      <div
        id="tours-mega-menu"
        onMouseEnter={openMega}
        onMouseLeave={closeMegaSoon}
        className="absolute inset-x-0 top-full hidden lg:block"
      >
        <div className="container-page">
          <div
            className={cn(
              "grid overflow-hidden rounded-b-2xl border border-t-0 border-grey-200 bg-white text-charcoal-900 shadow-[0_30px_60px_-30px_rgba(7,27,48,0.45)]",
              !hasFeatured && "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.42fr)]",
            )}
          >
            <div className="p-8 xl:p-10">
              <div className={cn("grid gap-10", hasFeatured ? "grid-cols-3" : "grid-cols-2")}>
                <MegaColumn title={labels.exploreTours} links={tourLinks} onPick={() => setMegaOpen(false)} />
                <MegaColumn title={labels.discoverEgypt} links={discoverLinks} onPick={() => setMegaOpen(false)} />
                {hasFeatured && (
                  <div>
                    <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-gold-700 uppercase rtl:tracking-normal">
                      {labels.featured}
                    </p>
                    <ul className="mt-5 space-y-3">
                      {shownFeatured.map((f) => (
                        <li key={f.id}>
                          <Link
                            href={`${base}/${f.type === "TOUR" ? "tours" : "excursions"}/${f.slug}`}
                            onClick={() => setMegaOpen(false)}
                            className="group flex items-center gap-3 rounded-xl p-1.5 outline-none hover:bg-ivory-50 focus-visible:ring-2 focus-visible:ring-teal-600"
                          >
                            <span className="relative block size-16 shrink-0 overflow-hidden rounded-lg bg-navy-900">
                              {f.image && (
                                // eslint-disable-next-line @next/next/no-img-element -- stored media is served as-is (D-045)
                                <img
                                  src={photoAt(f.image.url, 480, f.image.width)}
                                  alt=""
                                  loading="lazy"
                                  className="size-full object-cover"
                                  style={f.image.position ? { objectPosition: f.image.position } : undefined}
                                />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="line-clamp-2 block text-sm font-medium leading-snug text-navy-900 group-hover:text-teal-600">
                                {f.title}
                              </span>
                              {f.fromPrice && (
                                <span className="mt-0.5 block text-xs text-grey-600">
                                  {labels.from.replace("{price}", money(f.fromPrice, f.currency, locale))}
                                </span>
                              )}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <Link
                href={`${base}/tours`}
                onClick={() => setMegaOpen(false)}
                className="group mt-8 inline-flex items-center gap-2 text-sm font-medium text-navy-900 hover:text-teal-600"
              >
                {labels.viewAllTours}
                <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" />
              </Link>
            </div>
            {!hasFeatured && (
            <div className="relative isolate hidden min-h-72 overflow-hidden bg-navy-950 lg:block">
              {featured[0]?.image && (
                // eslint-disable-next-line @next/next/no-img-element -- decorative
                <img src={featured[0].image.url} srcSet={photoSrcSet(featured[0].image.url, featured[0].image.width)} sizes="33vw" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover opacity-80" />
              )}
              <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950 via-navy-950/40 to-transparent" />
              <div className="flex h-full flex-col justify-end p-8">
                <span aria-hidden className="mb-4 h-px w-10 bg-gold-500" />
                <p className="font-display text-3xl leading-tight font-light text-white italic">{labels.megaTitle}</p>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
      )}

      <Drawer isOpen={menuOpen} onOpenChange={setMenuOpen} title={labels.navLabel} hideTitle closeLabel={labels.closeMenu}>
        <nav aria-label={labels.navLabel}>
          <ul className="flex flex-col">
            <li>
              <DrawerLink href={base} label={labels.home} current={isActive(base)} onPick={() => setMenuOpen(false)} />
            </li>
            <li className="border-b border-grey-200">
              <details className="group" open={toursActive}>
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-display text-2xl text-navy-900 outline-none focus-visible:ring-2 focus-visible:ring-teal-600 [&::-webkit-details-marker]:hidden">
                  {labels.tours}
                  <ChevronDown aria-hidden className="size-5 text-gold-700 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="flex flex-col gap-1 pb-4 ps-1">
                  {[...tourLinks, ...discoverLinks].map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={isActive(l.href) ? "page" : undefined}
                        className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-[0.95rem] text-charcoal-900 hover:bg-grey-50 aria-[current=page]:text-teal-600"
                      >
                        <l.icon aria-hidden className="size-4 text-gold-700" />
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
            {primary.slice(1).map((l) => (
              <li key={l.href}>
                <DrawerLink href={l.href} label={l.label} current={isActive(l.href)} onPick={() => setMenuOpen(false)} />
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href={`${base}/tailor-made-tours`}
          onClick={() => setMenuOpen(false)}
          className="mt-8 flex h-12 items-center justify-center rounded-full bg-navy-900 text-sm font-medium text-white hover:bg-navy-800"
        >
          {labels.planTrip}
        </Link>
        <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
          {[
            [`${base}/login`, labels.login],
            [`${base}/register`, labels.register],
            [`${base}/track-booking`, labels.trackBooking],
            [`${base}/saved`, labels.saved],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href!}
              onClick={() => setMenuOpen(false)}
              className="font-medium text-navy-900 underline-offset-4 hover:underline"
            >
              {label}
            </Link>
          ))}
        </div>
      </Drawer>
    </header>
  );
}

function MegaColumn({
  title,
  links,
  onPick,
}: {
  title: string;
  links: { href: string; label: string; hint: string; icon: typeof Compass }[];
  onPick: () => void;
}) {
  return (
    <div>
      <p className="text-[0.7rem] font-semibold tracking-[0.2em] text-gold-700 uppercase rtl:tracking-normal">{title}</p>
      <ul className="mt-4 flex flex-col gap-1">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              onClick={onPick}
              className="group flex items-start gap-3 rounded-xl px-3 py-2.5 -mx-3 outline-none transition-colors hover:bg-grey-50 focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-grey-200 text-navy-900 transition-colors group-hover:border-teal-600 group-hover:text-teal-600">
                <l.icon aria-hidden className="size-4" />
              </span>
              <span>
                <span className="block text-[0.95rem] font-medium text-navy-900 group-hover:text-teal-600">{l.label}</span>
                <span className="block text-xs text-grey-500">{l.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DrawerLink({ href, label, current, onPick }: { href: string; label: string; current: boolean; onPick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onPick}
      aria-current={current ? "page" : undefined}
      className="block border-b border-grey-200 py-4 font-display text-2xl text-navy-900 aria-[current=page]:text-teal-600"
    >
      {label}
    </Link>
  );
}

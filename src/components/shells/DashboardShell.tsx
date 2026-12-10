"use client";

import {
  ChevronDown,
  ChevronRight,
  Globe,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/Logo";
import { ToastProvider } from "@/components/ui/Feedback";
import { cn } from "@/lib/cn";
import type { DashboardNavGroup } from "@/lib/dashboard/navigation";
import { activeItem, DashboardNavList } from "./DashboardNavList";
import { DashboardLanguageToggle } from "@/components/dashboard/DashboardLanguage";

const STORE_KEY = "nilevia.dashboard.sidebar";
const STORE_EVENT = "nilevia:sidebar";
const subscribe = (cb: () => void) => {
  window.addEventListener(STORE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(STORE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const readCollapsed = () => {
  try {
    return localStorage.getItem(STORE_KEY) === "collapsed";
  } catch {
    return false;
  }
};

/**
 * Staff platform frame: navy sidebar (permission-filtered, collapsible, remembered per browser),
 * a header with breadcrumbs, quick actions and the user menu, and a light grey canvas.
 * Pages render their own `<h1>`; `title` is only used by the design-system preview.
 */
export function DashboardShell({
  nav,
  activeHref,
  title,
  userName,
  userRole,
  userMenu,
  search,
  websiteHref,
  quickActions = [],
  children,
}: {
  nav: DashboardNavGroup[];
  activeHref?: string;
  title?: string;
  userName: string;
  userRole?: string;
  userMenu?: ReactNode;
  /** D-067: global search beside the title, and the public website opened in a new tab. */
  search?: ReactNode;
  websiteHref?: string;
  quickActions?: { label: string; href: string }[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const [drawer, setDrawer] = useState(false);

  // Dropdowns built on <details data-menu> close on an outside click, on Escape and after choosing a link.
  useEffect(() => {
    const open = () => [...document.querySelectorAll<HTMLDetailsElement>("details[data-menu][open]")];
    const onDown = (e: PointerEvent) => {
      for (const d of open()) if (!d.contains(e.target as Node)) d.open = false;
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest("details[data-menu] a");
      if (link) link.closest("details")!.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      for (const d of open()) {
        d.open = false;
        d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggleCollapsed = () => {
    try {
      localStorage.setItem(STORE_KEY, collapsed ? "expanded" : "collapsed");
    } catch {}
    window.dispatchEvent(new Event(STORE_EVENT));
  };

  const hit = activeItem(nav, current);
  const crumbs: { label: string; href?: string }[] = [{ label: "Dashboard", href: "/dashboard" }];
  if (hit && hit.item.href !== "/dashboard") {
    const path = hit.item.href.split("?")[0]!;
    crumbs.push({ label: hit.group.label });
    if (!("groupOnly" in hit)) {
      crumbs.push({ label: hit.item.label, href: path });
      if (current !== path) crumbs.push({ label: "Details" });
    }
  }
  const initials = userName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="admin-ui flex min-h-[640px] text-sm text-charcoal-900 print:bg-white">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col bg-[linear-gradient(180deg,#0b1f35_0%,#0f2840_60%,#12304a_100%)] text-white shadow-[4px_0_24px_-12px_rgb(6_27_53/0.5)] transition-[width] duration-200 lg:flex print:hidden",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-white/10",
            collapsed ? "justify-center" : "px-5",
          )}
        >
          <Link href="/dashboard" aria-label="Dashboard home">
            {collapsed ? (
              <Logo variant="mark-reversed" height={26} alt="Egypt Nilevia" />
            ) : (
              <Logo variant="wordmark-reversed" height={24} alt="Egypt Nilevia" />
            )}
          </Link>
        </div>
        <DashboardNavList nav={nav} activeHref={activeHref} collapsed={collapsed} />
        <div className={cn("border-t border-white/10", collapsed ? "p-2" : "p-3")}>
          <Link
            href="/"
            target="_blank"
            rel="noopener"
            aria-label={collapsed ? "Open the website in a new tab" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg bg-white/[0.06] text-[0.82rem] text-white/85 ring-1 ring-white/10 hover:bg-white/[0.12] hover:text-white",
              collapsed ? "h-10 justify-center" : "px-3 py-2.5",
            )}
          >
            <Globe aria-hidden className="size-4 text-[#5fd3cf]" />
            {!collapsed && (
              <span>
                Open the website<span className="sr-only"> in a new tab</span>
              </span>
            )}
          </Link>
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-admin-900/50 backdrop-blur-[2px]"
            onClick={() => setDrawer(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard menu"
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-[linear-gradient(180deg,#0b1f35_0%,#12304a_100%)] text-white shadow-lift"
          >
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <Logo variant="wordmark-reversed" height={22} alt="Egypt Nilevia" />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawer(false)}
                className="rounded-md p-1.5 hover:bg-white/10"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <DashboardNavList nav={nav} activeHref={activeHref} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-admin-line bg-white/90 px-4 shadow-[0_1px_0_rgb(255_255_255/0.8),0_8px_24px_-18px_rgb(6_27_53/0.35)] backdrop-blur-md sm:px-6 print:hidden">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawer(true)}
            className="rounded-lg p-2 text-grey-700 hover:bg-admin-soft hover:text-admin-royal lg:hidden"
          >
            <MenuIcon aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            onClick={toggleCollapsed}
            className="hidden rounded-lg p-2 text-grey-700 hover:bg-admin-soft hover:text-admin-royal lg:block"
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden className="size-5 rtl:-scale-x-100" />
            ) : (
              <PanelLeftClose aria-hidden className="size-5 rtl:-scale-x-100" />
            )}
          </button>
          {title ? (
            <p className="text-base font-semibold text-admin-900">{title}</p>
          ) : (
            <nav aria-label="Breadcrumb" className="hidden min-w-0 sm:block">
              <ol className="flex items-center gap-1.5 truncate text-[0.82rem] text-grey-500">
                {crumbs.map((c, i) => {
                  const last = i === crumbs.length - 1;
                  return (
                    <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
                      {c.href && !last ? (
                        <Link href={c.href} className="hover:text-admin-royal">
                          {c.label}
                        </Link>
                      ) : (
                        <span
                          aria-current={last ? "page" : undefined}
                          className={cn(last && "font-medium text-admin-900")}
                        >
                          {c.label}
                        </span>
                      )}
                      {!last && <ChevronRight aria-hidden className="size-3.5 rtl:rotate-180" />}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
          {search && <div className="hidden min-w-36 flex-1 md:flex">{search}</div>}
          <div className="ms-auto flex items-center gap-2">
            <DashboardLanguageToggle />
            {websiteHref && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener"
                className="flex h-10 items-center gap-2 rounded-xl border border-admin-line bg-white px-3 text-[0.84rem] font-medium text-admin-900 hover:border-admin-teal hover:text-admin-teal"
              >
                <Globe aria-hidden className="size-4" />
                <span className="hidden sm:inline">Website</span>
                <span className="sr-only"> (opens the public website in a new tab)</span>
              </a>
            )}
            {quickActions.length > 0 && (
              <details data-menu className="relative">
                <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl bg-admin-teal px-4 text-[0.84rem] font-semibold text-white shadow-[0_6px_16px_-6px_rgb(20_125_128/0.7)] ring-1 ring-white/10 hover:-translate-y-px hover:bg-admin-teal-ink hover:shadow-lift [&::-webkit-details-marker]:hidden">
                  <Plus aria-hidden className="size-4" />
                  <span className="hidden sm:inline">Create</span>
                </summary>
                <ul className="absolute end-0 z-40 mt-2 w-56 rounded-xl border border-grey-200 bg-white p-1.5 shadow-lift">
                  {quickActions.map((a) => (
                    <li key={a.href}>
                      <Link
                        href={a.href}
                        className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-admin-soft hover:text-admin-royal"
                      >
                        {a.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <details data-menu className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-xl border border-transparent p-1 pe-2 hover:border-admin-sky hover:bg-admin-soft [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden
                  className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-admin-royal to-admin-teal text-xs font-semibold text-white shadow-card ring-2 ring-white"
                >
                  {initials}
                </span>
                <span className="hidden text-start leading-tight md:block">
                  <span className="block text-[0.82rem] font-medium text-admin-900">{userName}</span>
                  {userRole && <span className="block text-xs text-grey-500">{userRole}</span>}
                </span>
                <ChevronDown aria-hidden className="hidden size-4 text-grey-500 md:block" />
                <span className="sr-only md:hidden">Account menu</span>
              </summary>
              <div className="absolute end-0 z-40 mt-2 w-56 rounded-xl border border-grey-200 bg-white p-1.5 shadow-lift">
                <p className="border-b border-grey-200 px-3 py-2 text-xs text-grey-500 md:hidden">
                  {userName}
                  {userRole ? ` · ${userRole}` : ""}
                </p>
                {userMenu}
              </div>
            </details>
          </div>
        </header>
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <ToastProvider dismissLabel="Dismiss">{children}</ToastProvider>
        </div>
      </div>
    </div>
  );
}

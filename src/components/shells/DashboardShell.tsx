"use client";

import { ChevronRight, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Plus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/Logo";
import { ToastProvider } from "@/components/ui/Feedback";
import { cn } from "@/lib/cn";
import type { DashboardNavGroup } from "@/lib/dashboard/navigation";
import { activeItem, DashboardNavList } from "./DashboardNavList";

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
  quickActions = [],
  children,
}: {
  nav: DashboardNavGroup[];
  activeHref?: string;
  title?: string;
  userName: string;
  userRole?: string;
  userMenu?: ReactNode;
  quickActions?: { label: string; href: string }[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const [drawer, setDrawer] = useState(false);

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
          "sticky top-0 hidden h-dvh shrink-0 flex-col bg-[linear-gradient(180deg,#061b35_0%,#0a2647_60%,#0d2e57_100%)] text-white shadow-[4px_0_24px_-12px_rgb(6_27_53/0.5)] transition-[width] duration-200 lg:flex print:hidden",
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
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-[linear-gradient(180deg,#061b35_0%,#0d2e57_100%)] text-white shadow-lift"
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
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-admin-sky/70 bg-white/85 px-4 backdrop-blur-md sm:px-6 print:hidden">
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
          <div className="ms-auto flex items-center gap-2">
            {quickActions.length > 0 && (
              <details className="relative">
                <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg bg-gradient-to-b from-admin-royal to-admin-900 px-3.5 text-[0.82rem] font-medium text-white shadow-[0_1px_2px_rgb(6_27_53/0.2)] hover:shadow-lift [&::-webkit-details-marker]:hidden">
                  <Plus aria-hidden className="size-4" />
                  <span className="hidden sm:inline">Create</span>
                </summary>
                <ul className="absolute end-0 z-40 mt-2 w-56 rounded-xl border border-grey-200 bg-white p-1.5 shadow-lift">
                  {quickActions.map((a) => (
                    <li key={a.href}>
                      <Link href={a.href} className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-admin-soft hover:text-admin-royal">
                        {a.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-xl p-1 pe-2 hover:bg-admin-soft [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden
                  className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-admin-royal to-admin-teal text-xs font-semibold text-white ring-2 ring-white shadow-card"
                >
                  {initials}
                </span>
                <span className="hidden text-start leading-tight md:block">
                  <span className="block text-[0.82rem] font-medium text-admin-900">{userName}</span>
                  {userRole && <span className="block text-xs text-grey-500">{userRole}</span>}
                </span>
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

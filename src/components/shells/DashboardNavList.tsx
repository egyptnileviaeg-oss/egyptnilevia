"use client";

import {
  BarChart3,
  CalendarCheck,
  ChevronDown,
  CreditCard,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  type LucideIcon,
  Map as MapIcon,
  Megaphone,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { DashboardNavGroup, DashboardNavItem } from "@/lib/dashboard/navigation";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  bookings: CalendarCheck,
  tours: MapIcon,
  customers: Users,
  content: FileText,
  media: ImageIcon,
  payments: CreditCard,
  marketing: Megaphone,
  seo: Search,
  staff: ShieldCheck,
  settings: Settings,
  reports: BarChart3,
};
export const navIcon = (key: string): LucideIcon => ICONS[key] ?? LayoutDashboard;

/** The nav item that best matches the URL: exact (incl. query) first, then the longest path prefix. */
export function activeItem(nav: DashboardNavGroup[], pathname: string, search = "") {
  const all = nav.flatMap((g) => g.items.map((i) => ({ group: g, item: i })));
  const full = search ? `${pathname}?${search}` : pathname;
  const exact = all.find((x) => x.item.href === full) ?? all.find((x) => x.item.href === pathname);
  if (exact) return exact;
  // Same page, different filter (e.g. /dashboard/products for "All Tours"): the group only.
  const samePath = all.find((x) => x.item.href.split("?")[0] === pathname);
  if (samePath) return { ...samePath, groupOnly: true };
  return all
    .filter((x) => {
      const path = x.item.href.split("?")[0]!;
      return path !== "/dashboard" && pathname.startsWith(`${path}/`);
    })
    .sort((a, b) => b.item.href.length - a.item.href.length)[0];
}

/**
 * Grouped, expandable sidebar. Collapsed (desktop) it shows one icon per group with a hover/focus label.
 * The current page is taken from the URL unless `activeHref` is given (design-system preview).
 */
export function DashboardNavList({
  nav,
  activeHref,
  collapsed = false,
  onNavigate,
}: {
  nav: DashboardNavGroup[];
  activeHref?: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;
  const active = activeItem(nav, current);
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(active ? [active.group.label] : [nav[0]?.label]),
  );
  const toggle = (label: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(label)) n.delete(label);
      else n.add(label);
      return n;
    });

  return (
    <nav aria-label="Dashboard" className={cn("flex-1 overflow-y-auto py-3", collapsed ? "px-2" : "px-3")}>
      <ul className="space-y-0.5">
        {nav.map((g) => {
          const Icon = navIcon(g.icon);
          const isActiveGroup = active?.group.label === g.label;
          if (collapsed) {
            return (
              <li key={g.label} className="group/tip relative">
                <Link
                  href={g.items[0]!.href}
                  aria-label={g.label}
                  aria-current={isActiveGroup ? "true" : undefined}
                  onClick={onNavigate}
                  className="flex h-10 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white aria-[current=true]:bg-admin-800 aria-[current=true]:text-white"
                >
                  <Icon aria-hidden className="size-[18px]" />
                </Link>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute start-full top-1/2 z-50 ms-2 hidden -translate-y-1/2 rounded-md bg-admin-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white ring-1 ring-white/10 group-focus-within/tip:block group-hover/tip:block"
                >
                  {g.label}
                </span>
              </li>
            );
          }
          const isOpen = open.has(g.label);
          const id = `nav-${g.icon}`;
          return (
            <li key={g.label}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => toggle(g.label)}
                className={cn(
                  "flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-[0.84rem] font-medium hover:bg-white/10",
                  isActiveGroup ? "text-white" : "text-white/75",
                )}
              >
                <Icon aria-hidden className="size-[18px] shrink-0" />
                <span className="flex-1 text-start">{g.label}</span>
                <ChevronDown
                  aria-hidden
                  className={cn("size-4 opacity-60 transition-transform", isOpen && "rotate-180")}
                />
              </button>
              <ul
                id={id}
                hidden={!isOpen}
                className="ms-[1.3rem] mt-0.5 mb-1.5 border-s border-white/10 ps-2"
              >
                {g.items.map((i) => (
                  <NavLink
                    key={i.href}
                    item={i}
                    current={!!active && !("groupOnly" in active) && active.item.href === i.href}
                    onNavigate={onNavigate}
                  />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NavLink({
  item,
  current,
  onNavigate,
}: {
  item: DashboardNavItem;
  current: boolean;
  onNavigate?: () => void;
}) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={current ? "page" : undefined}
        onClick={onNavigate}
        className="block rounded-md px-2.5 py-1.5 text-[0.82rem] text-white/70 hover:bg-white/10 hover:text-white aria-[current=page]:bg-admin-800 aria-[current=page]:font-medium aria-[current=page]:text-white"
      >
        {item.label}
      </Link>
    </li>
  );
}

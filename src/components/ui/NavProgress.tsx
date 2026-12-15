"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

/** Top-of-page loading bar: starts on an internal link click or router.push, ends when the new URL renders. */
export function startNavProgress() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("nv-nav-start"));
}

function isInternalNav(e: MouseEvent): string | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return null;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return null;
  if (url.pathname === location.pathname && url.search === location.search) return null;
  if (url.pathname.startsWith("/media/") || url.pathname.startsWith("/api/")) return null;
  return url.href;
}

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const active = useRef(false);

  useEffect(() => {
    const start = () => {
      if (active.current) return;
      active.current = true;
      setVisible(true);
      setWidth(8);
      timer.current = setInterval(() => setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w)), 200);
    };
    const onClick = (e: MouseEvent) => {
      if (isInternalNav(e)) start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("nv-nav-start", start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("nv-nav-start", start);
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  // The new URL has rendered: finish and fade out.
  useEffect(() => {
    if (!active.current) return;
    active.current = false;
    if (timer.current) clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- completes the bar after navigation
    setWidth(100);
    const t = setTimeout(() => {
      setVisible(false);
      setWidth(0);
    }, 350);
    return () => clearTimeout(t);
  }, [pathname, search]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[3px]"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 300ms" }}
    >
      <div
        className="h-full bg-[#167C80] shadow-[0_0_8px_#167C80]"
        style={{ width: `${width}%`, transition: "width 200ms ease-out" }}
      />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}

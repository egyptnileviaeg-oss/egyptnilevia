"use client";

import { Download, RefreshCw, Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Dashboard PWA (D-066): registers the dashboard-only service worker, offers "Install app" when the
 * browser supports it, and shows a reload prompt when a new version is waiting.
 */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
let installed = false;
let reloadRequested = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

if (typeof window !== "undefined") {
  // The layout's inline script catches the event early (it can fire before this module loads).
  const w = window as Window & { __nvInstall?: InstallEvent };
  deferred = w.__nvInstall ?? null;
  window.addEventListener("nv-install", () => {
    deferred = w.__nvInstall ?? null;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    emit();
  });
}

const standalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
const isIos = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Registers the service worker and shows "New version available" when an update is waiting. */
export function PwaClient() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    // Reload only after the person pressed "Reload": the first install also changes the controller
    // (clients.claim) and must not reload the page under them.
    const onChange = () => {
      if (!reloadRequested) return;
      reloadRequested = false;
      location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    navigator.serviceWorker
      .register("/dashboard-sw.js", { scope: "/dashboard" })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          sw?.addEventListener("statechange", () => {
            if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
          });
        });
      })
      .catch(() => {});
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onChange);
  }, []);
  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-admin-900 p-4 text-sm text-white shadow-lift">
      <RefreshCw aria-hidden className="size-5 shrink-0 text-admin-gold" />
      <span className="flex-1">A new version of the dashboard is ready.</span>
      <button type="button" onClick={() => {
          reloadRequested = true;
          waiting.postMessage("SKIP_WAITING");
        }} className="rounded-full bg-white px-3 py-1.5 font-medium text-admin-900">
        Reload
      </button>
    </div>
  );
}

const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[0.84rem] font-medium text-admin-ink transition-colors hover:bg-admin-soft";

/** "Install app" in the profile menu: the browser's install prompt where supported, otherwise how to install by hand. */
export function InstallAppButton() {
  const state = useSyncExternalStore(
    subscribe,
    () => (installed || standalone() ? "installed" : deferred ? "ready" : isIos() ? "ios" : "manual"),
    () => "none",
  );
  const [hint, setHint] = useState(false);
  if (state === "installed" || state === "none") return null;
  if (state === "ios" || state === "manual")
    return (
      <div>
        <button type="button" className={item} onClick={() => setHint(!hint)} aria-expanded={hint}>
          <Smartphone aria-hidden className="size-4" /> Install app
        </button>
        {hint && (
          <p className="px-3 pb-2 text-xs text-admin-muted">
            {state === "ios"
              ? "In Safari, tap Share, then “Add to Home Screen”."
              : "In Chrome, tap the ⋮ menu, then “Install app” or “Add to Home screen”."}
          </p>
        )}
      </div>
    );
  return (
    <button
      type="button"
      className={item}
      onClick={async () => {
        const e = deferred;
        if (!e) return;
        await e.prompt();
        await e.userChoice.catch(() => null);
        deferred = null;
        emit();
      }}
    >
      <Download aria-hidden className="size-4" /> Install app
    </button>
  );
}

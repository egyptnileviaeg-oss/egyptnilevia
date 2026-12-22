"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useConsent } from "./SiteAnalytics";

/**
 * Counts page views for Dashboard → Website Analytics (D-073). Does nothing until the visitor allows
 * statistics. State lives outside React, so re-renders, Strict Mode and layout remounts never count twice.
 */
type Current = { url: string; id: string; visibleSince: number | null; seconds: number; sent: number };
let current: Current | null = null;
/** The referrer belongs to the first page of this document only. */
let referrerUsed = false;
/** One request at a time, so the first answer's cookie is in place before the next view is sent. */
let queue: Promise<unknown> = Promise.resolve();
let forget = false;

const ENDPOINT = "/api/views";

function pause(c: Current) {
  if (c.visibleSince !== null) c.seconds += (performance.now() - c.visibleSince) / 1000;
  c.visibleSince = null;
}
function engaged(c: Current) {
  const seconds = Math.round(c.seconds);
  if (seconds < 1 || seconds <= c.sent) return undefined;
  c.sent = seconds;
  return { id: c.id, seconds };
}

function open(url: string, path: string, category: string | null) {
  const previous = current;
  if (previous) pause(previous);
  current = { url, id: uuid(), visibleSince: performance.now(), seconds: 0, sent: 0 };
  const q = new URLSearchParams(location.search);
  const first = !referrerUsed;
  referrerUsed = true;
  const body = JSON.stringify({
    view: {
      id: current.id,
      path,
      category,
      ...(first && {
        referrer: document.referrer ? document.referrer.split(/[?#]/)[0]!.slice(0, 2000) : null,
        source: q.get("utm_source"),
        medium: q.get("utm_medium") ?? (q.has("gclid") || q.has("msclkid") ? "cpc" : null),
      }),
    },
    engaged: previous ? engaged(previous) : undefined,
  });
  queue = queue.then(() =>
    fetch(ENDPOINT, { method: "POST", body, keepalive: true, priority: "low" }).catch(() => undefined),
  );
}

/** `crypto.randomUUID` needs HTTPS and a recent browser; `getRandomValues` works everywhere. */
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function PageViews() {
  const allowed = useConsent()?.statistics;
  const path = usePathname();
  const category = useSearchParams().get("category");
  const url = `${path}|${category ?? ""}`;

  useEffect(() => {
    if (!allowed) return;
    forget = true;
    // Wait until the page is really on screen (background tabs, prerendering), after the page's own work.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", start);
      timer = setTimeout(() => {
        if (current?.url !== url) open(url, path, category);
      }, 300);
    };
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      document.removeEventListener("visibilitychange", start);
      clearTimeout(timer);
    };
  }, [allowed, url, path, category]);

  useEffect(() => {
    if (!allowed) return;
    const onVisibility = () => {
      if (!current) return;
      if (document.visibilityState === "visible") {
        current.visibleSince ??= performance.now();
        return;
      }
      pause(current);
      const e = engaged(current);
      if (e) navigator.sendBeacon(ENDPOINT, JSON.stringify({ engaged: e }));
    };
    // Coming back to a page the browser kept in memory is a new view.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) open(url, path, category);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onShow);
    };
  }, [allowed, url, path, category]);

  useEffect(() => {
    // Consent withdrawn in this visit: delete the cookie and stop.
    if (allowed !== false || !forget) return;
    forget = false;
    current = null;
    queue = queue.then(() => fetch(ENDPOINT, { method: "DELETE", keepalive: true }).catch(() => undefined));
  }, [allowed]);
  return null;
}

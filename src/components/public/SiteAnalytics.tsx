"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

const KEY = "nilevia.consent.analytics";

/**
 * Google Analytics 4, loaded only after the visitor accepts statistics cookies (D-062).
 * The choice is remembered in this browser; nothing loads while it is unanswered or declined.
 */
export function SiteAnalytics({
  id,
  labels,
}: {
  id: string;
  labels: { text: string; accept: string; decline: string };
}) {
  const [choice, setChoice] = useState<"yes" | "no" | null | undefined>(undefined);
  useEffect(() => {
    let v: string | null = null;
    try {
      v = localStorage.getItem(KEY);
    } catch {}
    // Reading browser storage has to wait until after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(v === "yes" || v === "no" ? v : null);
  }, []);
  const decide = (v: "yes" | "no") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    setChoice(v);
  };
  if (choice === "yes")
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="afterInteractive" />
        <Script id="ga-init" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",${JSON.stringify(id)},{anonymize_ip:true});`}
        </Script>
      </>
    );
  if (choice !== null) return null;
  return (
    <div
      role="region"
      aria-label={labels.accept}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-3xl flex-col gap-3 rounded-xl bg-navy-950 p-4 text-sm text-ivory-50 shadow-2xl sm:flex-row sm:items-center"
    >
      <p className="flex-1">{labels.text}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => decide("no")}
          className="rounded-md px-3 py-2 ring-1 ring-ivory-50/50 hover:bg-white/10"
        >
          {labels.decline}
        </button>
        <button
          type="button"
          onClick={() => decide("yes")}
          className="rounded-md bg-ivory-50 px-3 py-2 font-semibold text-navy-950 hover:bg-white"
        >
          {labels.accept}
        </button>
      </div>
    </div>
  );
}

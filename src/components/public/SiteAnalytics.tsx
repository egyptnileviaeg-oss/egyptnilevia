"use client";

import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Cookie consent (D-067, replaces the yes/no banner of D-062). Categories: necessary (always on),
 * statistics (Google Analytics) and marketing (unused today). Nothing optional loads before a choice;
 * the choice lives in this browser and can be changed on the Cookie Preferences page at any time.
 */
export type ConsentChoice = { statistics: boolean; marketing: boolean };
export type ConsentLabels = {
  title: string;
  intro: string;
  acceptAll: string;
  rejectAll: string;
  customise: string;
  save: string;
  saved: string;
  alwaysOn: string;
  necessary: string;
  necessaryBody: string;
  statistics: string;
  statisticsBody: string;
  marketing: string;
  marketingBody: string;
};

const KEY = "nilevia.consent.v2";
const OLD_KEY = "nilevia.consent.analytics";
const EVENT = "nilevia:consent";

function read(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(KEY);
    if (v) {
      const p = JSON.parse(v) as Partial<ConsentChoice>;
      return { statistics: p.statistics === true, marketing: p.marketing === true };
    }
    // Carry over the answer given in the earlier yes/no banner.
    const old = localStorage.getItem(OLD_KEY);
    if (old === "yes" || old === "no") return { statistics: old === "yes", marketing: false };
  } catch {}
  return null;
}

export function saveConsent(c: ConsentChoice) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...c, at: new Date().toISOString() }));
    localStorage.removeItem(OLD_KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

let cache: { raw: string | null | undefined; value: ConsentChoice | null } = { raw: undefined, value: null };
function snapshot(): ConsentChoice | null {
  let raw: string | null = null;
  try {
    raw = `${localStorage.getItem(KEY)}|${localStorage.getItem(OLD_KEY)}`;
  } catch {}
  if (raw !== cache.raw) cache = { raw, value: read() };
  return cache.value;
}
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** The visitor's saved choice; `undefined` during the server render and hydration. */
export function useConsent(): ConsentChoice | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}

const btn = "rounded-md px-3 py-2 text-sm font-medium";

export function SiteAnalytics({ id, gtmId, labels }: { id: string | null; gtmId?: string | null; labels: ConsentLabels }) {
  const choice = useConsent();
  const [custom, setCustom] = useState(false);
  if (choice?.statistics)
    return (
      <>
        {gtmId && (
          <Script id="gtm-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtm.js?id="+encodeURIComponent(${JSON.stringify(gtmId)});document.head.appendChild(s);`}
          </Script>
        )}
        {id && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="afterInteractive" />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",${JSON.stringify(id)},{anonymize_ip:true});`}
            </Script>
          </>
        )}
      </>
    );
  if (choice !== null) return null;
  return (
    <div
      role="region"
      aria-label={labels.title}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-xl bg-navy-950 p-4 text-sm text-ivory-50 shadow-2xl"
    >
      <p className="font-medium">{labels.title}</p>
      <p className="mt-1 text-ivory-50/85">{labels.intro}</p>
      {custom ? (
        <ConsentForm labels={labels} tone="dark" />
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => saveConsent({ statistics: false, marketing: false })} className={`${btn} ring-1 ring-ivory-50/50 hover:bg-white/10`}>
            {labels.rejectAll}
          </button>
          <button type="button" onClick={() => setCustom(true)} className={`${btn} ring-1 ring-ivory-50/50 hover:bg-white/10`}>
            {labels.customise}
          </button>
          <button type="button" onClick={() => saveConsent({ statistics: true, marketing: true })} className={`${btn} bg-ivory-50 font-semibold text-navy-950 hover:bg-white`}>
            {labels.acceptAll}
          </button>
        </div>
      )}
    </div>
  );
}

/** Category switches, used in the banner and on the Cookie Preferences page. */
export function ConsentForm({ labels, tone = "light" }: { labels: ConsentLabels; tone?: "light" | "dark" }) {
  const choice = useConsent();
  const [state, setState] = useState<ConsentChoice>({ statistics: false, marketing: false });
  const [done, setDone] = useState(false);
  useEffect(() => {
    // The saved choice is only known in the browser, after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (choice) setState(choice);
  }, [choice]);
  const dark = tone === "dark";
  const row = dark ? "border-white/15" : "border-grey-200";
  const muted = dark ? "text-ivory-50/75" : "text-grey-600";
  const item = (key: keyof ConsentChoice | null, title: string, body: string) => (
    <li className={`flex items-start justify-between gap-4 border-t py-3 ${row}`}>
      <span>
        <span className="block font-medium">{title}</span>
        <span className={`block text-sm ${muted}`}>{body}</span>
      </span>
      {key ? (
        <input
          type="checkbox"
          role="switch"
          aria-label={title}
          checked={state[key]}
          onChange={(e) => {
            setDone(false);
            setState({ ...state, [key]: e.target.checked });
          }}
          className="mt-1 size-5 shrink-0 accent-teal-600"
        />
      ) : (
        <span className={`shrink-0 text-xs ${muted}`}>{labels.alwaysOn}</span>
      )}
    </li>
  );
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        saveConsent(state);
        setDone(true);
      }}
    >
      <ul>
        {item(null, labels.necessary, labels.necessaryBody)}
        {item("statistics", labels.statistics, labels.statisticsBody)}
        {item("marketing", labels.marketing, labels.marketingBody)}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className={`${btn} ${dark ? "bg-ivory-50 text-navy-950" : "bg-navy-900 text-white hover:bg-navy-800"}`}>
          {labels.save}
        </button>
        {!dark && (
          <>
            <button type="button" onClick={() => setState({ statistics: false, marketing: false })} className={`${btn} ring-1 ring-grey-300`}>
              {labels.rejectAll}
            </button>
            <button type="button" onClick={() => setState({ statistics: true, marketing: true })} className={`${btn} ring-1 ring-grey-300`}>
              {labels.acceptAll}
            </button>
          </>
        )}
        <p role="status" className={`text-sm ${muted}`}>
          {done ? labels.saved : ""}
        </p>
      </div>
    </form>
  );
}

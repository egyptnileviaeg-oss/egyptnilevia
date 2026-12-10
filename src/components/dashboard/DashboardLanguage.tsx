"use client";

import { Languages } from "lucide-react";
import { useEffect } from "react";

/**
 * English/Arabic switch for the staff dashboard (D-069, supersedes the English-only D-033).
 * The choice lives in the `dash_lang` cookie. In Arabic the root layout's inline script sets
 * lang="ar" dir="rtl" before paint; this translator then swaps the English interface texts
 * for their Arabic versions in the page (and in anything React renders later). Content that
 * staff type (tour names, notes, emails) is never touched.
 */
export const DASH_LANG_COOKIE = "dash_lang";

/** Runs before paint: sets direction and hides the page until the first translation pass. */
export const dashboardLanguageScript = `(function(){try{if(/(?:^|; )${DASH_LANG_COOKIE}=ar(?:;|$)/.test(document.cookie)){var h=document.documentElement;h.lang='ar';h.dir='rtl';h.classList.add('nv-tr');setTimeout(function(){h.classList.remove('nv-tr')},1500)}}catch(e){}})();`;

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label", "alt"] as const;
const SKIP_SELECTOR = "[contenteditable],.ProseMirror,[data-no-translate]";

function makeTranslator(dict: Record<string, string>, patterns: [RegExp, string][]) {
  const lookup = (key: string): string | undefined => {
    if (Object.hasOwn(dict, key)) return dict[key];
    if (!/[A-Za-z]/.test(key)) return undefined;
    for (const [re, out] of patterns) {
      const m = re.exec(key);
      if (m)
        return out.replace(/\$(\d)/g, (_, i: string) => (Object.hasOwn(dict, m[+i]) ? dict[m[+i]] : m[+i]));
    }
    return undefined;
  };
  const tr = (s: string | null): string | null => {
    if (!s) return null;
    const key = s.replace(/\s+/g, " ").trim();
    const v = key && lookup(key);
    if (!v) return null;
    return (s.match(/^\s*/)?.[0] ?? "") + v + (s.match(/\s*$/)?.[0] ?? "");
  };
  const skipped = (el: Element | null) => !el || SKIP_TAGS.has(el.tagName) || !!el.closest(SKIP_SELECTOR);

  const text = (n: Text) => {
    if (skipped(n.parentElement)) return;
    const v = tr(n.nodeValue);
    if (v !== null && v !== n.nodeValue) n.nodeValue = v;
  };
  const attrs = (el: Element) => {
    if (skipped(el)) return;
    for (const a of ATTRS) {
      const v = tr(el.getAttribute(a));
      if (v !== null) el.setAttribute(a, v);
    }
    if (el instanceof HTMLInputElement && (el.type === "submit" || el.type === "button")) {
      const v = tr(el.value);
      if (v !== null) el.value = v;
    }
  };
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return text(root as Text);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    attrs(root as Element);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) text(n as Text);
      else attrs(n as Element);
    }
  };
  return { walk, text, attrs };
}

/** Mounted once in the dashboard root layout. Does nothing in English. */
export function DashboardTranslator() {
  useEffect(() => {
    const html = document.documentElement;
    if (html.lang !== "ar") return;
    let observer: MutationObserver | undefined;
    let cancelled = false;
    import("./i18n/ar").then(({ default: dict, patterns }) => {
      if (cancelled) return;
      const t = makeTranslator(dict, patterns);
      t.walk(document.body);
      html.classList.remove("nv-tr");
      observer = new MutationObserver((records) => {
        for (const r of records) {
          if (r.type === "characterData") t.text(r.target as Text);
          else if (r.type === "attributes") t.attrs(r.target as Element);
          else r.addedNodes.forEach((n) => t.walk(n));
        }
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...ATTRS],
      });
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);
  return null;
}

/** Header button: switches between English and Arabic and reloads the page. */
export function DashboardLanguageToggle() {
  const switchTo = (lang: "en" | "ar") => {
    document.cookie = `${DASH_LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
    location.reload();
  };
  return (
    <button
      type="button"
      data-no-translate
      onClick={() => switchTo(document.documentElement.lang === "ar" ? "en" : "ar")}
      className="flex h-10 min-w-10 shrink-0 items-center gap-2 rounded-xl border border-admin-line bg-white px-3 text-[0.84rem] font-medium text-admin-900 hover:border-admin-teal hover:text-admin-teal"
    >
      <Languages aria-hidden className="size-4" />
      <span lang="ar" className="[html[lang=ar]_&]:hidden">
        عربي
      </span>
      <span lang="en" className="hidden [html[lang=ar]_&]:inline">
        English
      </span>
      <span className="sr-only"> (dashboard language)</span>
    </button>
  );
}

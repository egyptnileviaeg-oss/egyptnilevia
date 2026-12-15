"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { SearchHit } from "@/server/modules/admin/search";

/**
 * Global search in the dashboard header (D-067). Ctrl/⌘ K focuses it; results arrive as you type and
 * only include what your role may open. Arrow keys move through the results; Enter opens one.
 */
export function DashboardSearch({ search }: { search: (q: string) => Promise<SearchHit[]> }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [active, setActive] = useState(0);
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setHits(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = window.setTimeout(
      () =>
        start(async () => {
          const r = await search(term);
          setHits(r);
          setActive(0);
        }),
      220,
    );
    return () => window.clearTimeout(t);
  }, [q, search]);
  const open = q.trim().length >= 2 && hits !== null;
  const go = (h: SearchHit) => {
    setHits(null);
    setQ("");
    navigate(h.href);
  };
  return (
    <div ref={box} className="relative min-w-0 flex-1 sm:max-w-md">
      <label htmlFor={`${id}-q`} className="sr-only">
        Search the dashboard
      </label>
      <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-grey-500" />
      <input
        ref={input}
        id={`${id}-q`}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && hits?.length ? `${id}-${active}` : undefined}
        autoComplete="off"
        value={q}
        placeholder="Search bookings, customers, tours…"
        onChange={(e) => {
          setQ(e.target.value);
          if (e.target.value.trim().length < 2) setHits(null);
        }}
        onKeyDown={(e) => {
          if (!open || !hits?.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % hits.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + hits.length) % hits.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(hits[active]!);
          } else if (e.key === "Escape") setHits(null);
        }}
        className="h-10 w-full rounded-xl border border-admin-line bg-admin-bg ps-9 pe-14 text-sm text-admin-900 outline-none placeholder:text-grey-500 focus:border-admin-teal focus:bg-white"
      />
      <kbd aria-hidden className="pointer-events-none absolute end-2 top-1/2 hidden -translate-y-1/2 rounded border border-admin-line px-1.5 text-[0.68rem] text-grey-500 sm:block">
        Ctrl K
      </kbd>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="absolute inset-x-0 top-12 z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-grey-200 bg-white p-1.5 shadow-lift">
          {hits!.length === 0 && <li className="px-3 py-2 text-sm text-grey-600">No results for “{q.trim()}”.</li>}
          {hits!.map((h, i) => {
            const head = i === 0 || hits![i - 1]!.group !== h.group;
            return (
              <li key={`${h.href}-${i}`} id={`${id}-${i}`} role="option" aria-selected={i === active}>
                {head && <p className="px-3 pt-2 pb-1 text-[0.68rem] font-semibold tracking-[0.12em] text-grey-600 uppercase">{h.group}</p>}
                <Link
                  href={h.href}
                  tabIndex={-1}
                  onClick={() => setHits(null)}
                  onMouseEnter={() => setActive(i)}
                  className={`block rounded-lg px-3 py-2 text-sm ${i === active ? "bg-admin-soft" : ""}`}
                >
                  <span className="block font-medium text-admin-900">{h.label}</span>
                  {h.detail && <span className="block text-xs text-grey-600">{h.detail}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

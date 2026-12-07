"use client";

import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import type { MegaMenuConfig } from "@/server/modules/cms/mega-menu";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../../action-state";
import { hintText, inputClass, labelText, Message, primaryButton, smallButton } from "../../form-bits";
import { MediaPicker } from "../MediaPicker";
import { saveMegaMenuAction } from "./actions";

type Product = { id: string; code: string; type: string; published: boolean; title: string; summary: string; city: string; image: string | null };

export function MegaMenuManager({
  config,
  products,
  images,
  canEdit,
}: {
  config: MegaMenuConfig;
  products: Product[];
  images: PickerMedia[];
  canEdit: boolean;
}) {
  const [items, setItems] = useState(config.items);
  const [limit, setLimit] = useState(config.limit);
  const [q, setQ] = useState("");
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const imageUrl = (id: string | null) => (id ? images.find((m) => m.id === id)?.thumbUrl : undefined);
  const results = products
    .filter((p) => !items.some((i) => i.productId === p.id))
    .filter((p) => !q || `${p.title} ${p.code} ${p.city}`.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 30);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j]!, n[i]!];
    setItems(n);
  };
  const shown = items.filter((i) => byId.get(i.productId)?.published).slice(0, limit);
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex flex-col gap-4 rounded-2xl border border-admin-line bg-white p-5 shadow-card">
        <h2 className="font-semibold text-admin-900">Featured experiences</h2>
        <label className="flex items-center gap-3">
          <span className={labelText}>Show up to</span>
          <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} disabled={!canEdit} className={`${inputClass} w-20`}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <span className={hintText}>in the menu</span>
        </label>
        {items.length === 0 && <p className="rounded-xl border border-dashed border-admin-line p-5 text-center text-sm text-grey-500">Nothing chosen yet: the menu shows only its links.</p>}
        <ol className="flex flex-col gap-3">
          {items.map((it, i) => {
            const p = byId.get(it.productId);
            return (
              <li key={it.productId} className={`flex flex-col gap-3 rounded-xl border p-3 ${i < limit ? "border-admin-line" : "border-dashed border-grey-300 opacity-70"}`}>
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {(imageUrl(it.assetId) ?? p?.image) ? <img src={(imageUrl(it.assetId) ?? p?.image)!} alt="" className="size-14 rounded-lg object-cover" /> : <span className="size-14 rounded-lg bg-admin-soft" />}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium text-admin-900">
                      {i + 1}. {p?.title ?? "(deleted experience)"}
                    </span>
                    <span className="text-grey-500">
                      {p ? `${p.type === "TOUR" ? "Tour" : "Excursion"} · ${p.city}` : ""} {p && !p.published && <strong className="text-warning-600"> · not published, hidden</strong>}
                      {i >= limit && " · over the limit, hidden"}
                    </span>
                  </span>
                  {canEdit && (
                    <span className="flex gap-1">
                      <button type="button" className={smallButton} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button type="button" className={smallButton} aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown className="size-3.5" />
                      </button>
                      <button type="button" className={smallButton} aria-label="Remove" onClick={() => setItems(items.filter((_, n) => n !== i))}>
                        <Trash2 className="size-3.5 text-danger-600" />
                      </button>
                    </span>
                  )}
                </div>
                {canEdit && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-admin-teal-ink">Use a different photo in the menu</summary>
                    <div className="mt-2 max-w-xs">
                      <MediaPicker
                        name={`img-${it.productId}`}
                        label="Menu photo (empty = the experience’s cover)"
                        value={it.assetId ?? ""}
                        library={images}
                        onChange={(id) => setItems(items.map((x, n) => (n === i ? { ...x, assetId: id || null } : x)))}
                      />
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
        {canEdit && (
          <div className="flex flex-col gap-2 border-t border-admin-line pt-4">
            <label className="relative">
              <span className="sr-only">Search tours and excursions</span>
              <Search aria-hidden className="absolute start-3 top-3 size-4 text-grey-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tours and excursions…" className={`${inputClass} w-full ps-9`} />
            </label>
            <ul className="max-h-72 divide-y divide-admin-line overflow-y-auto rounded-xl border border-admin-line">
              {results.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="flex-1">
                    {p.title} <span className="text-grey-500">· {p.type === "TOUR" ? "Tour" : "Excursion"} · {p.city}{!p.published && " · not published"}</span>
                  </span>
                  <button type="button" className={smallButton} disabled={items.length >= 12} onClick={() => setItems([...items, { productId: p.id, assetId: null }])}>
                    <Plus className="size-3.5" /> Add
                  </button>
                </li>
              ))}
              {results.length === 0 && <li className="px-3 py-4 text-center text-grey-500">No matches.</li>}
            </ul>
          </div>
        )}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={pending} className={primaryButton} onClick={() => start(async () => setState(await saveMegaMenuAction({ limit, items })))}>
              {pending ? "Saving…" : "Save menu"}
            </button>
            <Message state={state} />
          </div>
        )}
      </section>
      <section aria-label="Desktop preview" className="flex flex-col gap-3">
        <h2 className="font-semibold text-admin-900">Desktop preview</h2>
        <div className="overflow-hidden rounded-2xl border border-admin-line bg-white shadow-lift">
          <div className="grid grid-cols-[minmax(0,1fr)_9rem]">
            <div className="p-5">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold tracking-widest text-admin-gold-ink uppercase">Explore Tours</p>
                  <p className="mt-2 text-admin-900">All Tours</p>
                  <p className="text-admin-900">All Excursions</p>
                  <p className="text-admin-900">Tailor-Made Tours</p>
                </div>
                <div>
                  <p className="font-semibold tracking-widest text-admin-gold-ink uppercase">Discover Egypt</p>
                  <p className="mt-2 text-admin-900">Travel Guide</p>
                  <p className="text-admin-900">Tour Calendar</p>
                </div>
              </div>
              {shown.length > 0 && (
                <>
                  <p className="mt-5 border-t border-admin-line pt-4 text-[0.65rem] font-semibold tracking-widest text-admin-gold-ink uppercase">Featured Experiences</p>
                  <ul className="mt-3 grid grid-cols-3 gap-3">
                    {shown.map((it) => {
                      const p = byId.get(it.productId)!;
                      const src = imageUrl(it.assetId) ?? p.image;
                      return (
                        <li key={it.productId} className="text-[0.7rem]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {src ? <img src={src} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" /> : <span className="block aspect-[4/3] rounded-lg bg-admin-900" />}
                          <span className="mt-1.5 block font-medium text-admin-900">{p.title}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
            <div className="bg-admin-900" />
          </div>
        </div>
        <p className={hintText}>Prices and links come from each experience. Phones show a simple Tours list instead of this panel.</p>
      </section>
    </div>
  );
}

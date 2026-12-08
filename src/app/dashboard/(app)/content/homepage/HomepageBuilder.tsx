"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, GripVertical, Plus, Search, Trash2, X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { localeInfo, locales, type Locale } from "@/i18n/config";
import type { SectionView } from "@/server/modules/cms/homepage";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../../action-state";
import {
  areaClass,
  dangerButton,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  secondaryButton,
  smallButton,
} from "../../form-bits";
import { MediaPicker } from "../MediaPicker";

const PHOTO_LABEL: Record<string, string> = {
  intro: "Photo beside the text (optional)",
  why_us: "Photo above the reasons (optional)",
  tailor_made_cta: "Background photo (optional)",
  newsletter: "Photo beside the sign-up form (optional)",
};
import { LogoEditor } from "./LogoEditor";
import { PageHeroEditor } from "./PageHeroEditor";
import type { PageHeroesEdit } from "@/server/modules/cms/page-heroes";
import type { LogoConfig } from "@/server/modules/cms/brand";
import { addSectionAction, moveSectionAction, removeSectionAction, saveSectionAction } from "./actions";

type PickProduct = { id: string; type: "TOUR" | "EXCURSION"; code: string; title: string; destination: string; image: string | null; isFeatured: boolean };
type CopyField = { name: string; label: string; long?: boolean; required?: boolean; href?: boolean };
type Props = {
  sections: SectionView[];
  copy: Record<string, CopyField[]>;
  addable: { type: string; label: string }[];
  destinations: { key: string; name: string }[];
  products: PickProduct[];
  images: PickerMedia[];
  videos: PickerMedia[];
  canEdit: boolean;
  logos: LogoConfig;
  heroes: PageHeroesEdit;
  heroSlots: readonly { key: string; label: string; path: string }[];
};
const WITH_LIMIT = ["featured_tours", "featured_excursions", "destinations", "testimonials", "reels", "experiences", "travel_guide", "journal"];
const POSITIONS: [string, string][] = [
  ["center", "Centre"],
  ["top", "Top"],
  ["bottom", "Bottom"],
  ["left", "Left"],
  ["right", "Right"],
  ["left top", "Top left"],
  ["right top", "Top right"],
  ["left bottom", "Bottom left"],
  ["right bottom", "Bottom right"],
];

/** Hero media controls: video or photo, desktop and phone photos, overlay strength and focus point. */
function HeroMediaFields({ s, p }: { s: SectionView; p: Props }) {
  const [mode, setMode] = useState(String(s.settings.mediaType ?? (s.settings.videoAssetId ? "video" : "image")));
  const [overlay, setOverlay] = useState(Number(s.settings.overlay ?? 45));
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-admin-line bg-admin-soft/40 p-4">
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className={`${labelText} mb-1`}>Hero shows</legend>
        {[
          ["video", "Background video"],
          ["image", "Photo"],
        ].map(([v, l]) => (
          <label key={v} className="flex items-center gap-1.5 text-sm">
            <input type="radio" name="mediaType" value={v} checked={mode === v} onChange={() => setMode(v!)} /> {l}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 md:grid-cols-3">
        <MediaPicker
          name="posterAssetId"
          label={mode === "video" ? "Poster / fallback photo" : "Desktop photo (landscape)"}
          value={String(s.settings.posterAssetId ?? "")}
          library={p.images}
          disabled={!p.canEdit}
        />
        <MediaPicker
          name="mobileAssetId"
          label="Phone photo (optional, portrait)"
          value={String(s.settings.mobileAssetId ?? "")}
          library={p.images}
          disabled={!p.canEdit}
        />
        <div className={mode === "video" ? "" : "opacity-50"}>
          <MediaPicker
            name="videoAssetId"
            label="Background video (MP4 or WebM)"
            value={String(s.settings.videoAssetId ?? "")}
            library={p.videos}
            kind="video"
            disabled={!p.canEdit}
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Dark overlay: {overlay}%</span>
          <input type="range" name="overlay" min={0} max={90} step={5} value={overlay} onChange={(e) => setOverlay(Number(e.target.value))} />
          <span className={hintText}>Keeps the heading readable over bright photos. 40–55% suits most images.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Focus point (crop)</span>
          <select name="position" defaultValue={String(s.settings.position ?? "center")} className={inputClass}>
            {POSITIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <span className={hintText}>Which part of the photo or video stays visible on narrow screens.</span>
        </label>
      </div>
      <p className={hintText}>
        Videos autoplay muted and loop on screens 768px and wider; phones always get the photo, so no video is downloaded there.
      </p>
    </div>
  );
}

/** Featured tours or excursions: search the published products, pick them and set their order. */
function ProductPicker({ s, p }: { s: SectionView; p: Props }) {
  const type = s.type === "featured_tours" ? "TOUR" : "EXCURSION";
  const all = useMemo(() => p.products.filter((x) => x.type === type), [p.products, type]);
  const [ids, setIds] = useState<string[]>(() => ((s.settings.productIds as string[]) ?? []).filter((id) => all.some((x) => x.id === id)));
  const [q, setQ] = useState("");
  const byId = (id: string) => all.find((x) => x.id === id)!;
  const found = all.filter((x) => !ids.includes(x.id) && `${x.title} ${x.code} ${x.destination}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const move = (i: number, d: number) => {
    const n = [...ids];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    setIds(n);
  };
  const noun = type === "TOUR" ? "tours" : "excursions";
  return (
    <div className="flex flex-col gap-3">
      {ids.map((id) => (
        <input key={id} type="hidden" name="productIds" value={id} />
      ))}
      <div>
        <p className={labelText}>Chosen {noun} ({ids.length}/12)</p>
        <p className={hintText}>Shown on the homepage in this order. Choose none to show the {noun} marked Featured.</p>
      </div>
      {ids.length > 0 && (
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ids.map((id, i) => {
            const x = byId(id);
            return (
              <li key={id} className="overflow-hidden rounded-xl border border-admin-line bg-white shadow-card">
                <div className="relative aspect-[4/3] bg-admin-900">
                  {x.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={x.image} alt="" className="h-full w-full object-cover" />
                  )}
                  <span className="absolute start-2 top-2 rounded-full bg-admin-900/85 px-2 py-0.5 text-xs font-semibold text-white">{i + 1}</span>
                </div>
                <div className="flex flex-col gap-1 p-3">
                  <p className="text-xs text-admin-muted">{x.destination || x.code}</p>
                  <p className="line-clamp-2 font-display text-lg leading-tight text-admin-900">{x.title}</p>
                  <div className="mt-1 flex gap-1">
                    <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${x.title} earlier`}>
                      <ArrowUp aria-hidden className="size-3.5" />
                    </button>
                    <button type="button" className={smallButton} disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${x.title} later`}>
                      <ArrowDown aria-hidden className="size-3.5" />
                    </button>
                    <button type="button" className={smallButton} onClick={() => setIds(ids.filter((y) => y !== id))} aria-label={`Remove ${x.title}`}>
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <label className="relative block max-w-md">
        <span className="sr-only">Search {noun}</span>
        <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-admin-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${noun} by name, code or city`} className={`${inputClass} ps-9`} />
      </label>
      {found.length === 0 ? (
        <p className={hintText}>{all.length === 0 ? `No published ${noun} yet.` : "Nothing else matches."}</p>
      ) : (
        <ul className="divide-y divide-admin-line rounded-xl border border-admin-line bg-white">
          {found.map((x) => (
            <li key={x.id} className="flex items-center gap-3 p-2">
              <span className="size-12 shrink-0 overflow-hidden rounded-md bg-admin-900">
                {x.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={x.image} alt="" className="h-full w-full object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-admin-900">{x.title}</span>
                <span className="block text-xs text-admin-muted">
                  {x.code}
                  {x.destination && ` · ${x.destination}`}
                  {x.isFeatured && " · Featured"}
                </span>
              </span>
              <button type="button" className={smallButton} disabled={ids.length >= 12} onClick={() => setIds([...ids, x.id])}>
                <Plus aria-hidden className="size-3.5" /> Add
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Tab = "content" | "background" | "settings";

function settingsFrom(d: FormData) {
  return {
    limit: d.get("limit") ? Number(d.get("limit")) : undefined,
    keys: d.getAll("keys").map(String),
    productIds: d.getAll("productIds").map(String),
    posterAssetId: String(d.get("posterAssetId") ?? "") || undefined,
    videoAssetId: String(d.get("videoAssetId") ?? "") || undefined,
    mobileAssetId: String(d.get("mobileAssetId") ?? "") || undefined,
    mediaType: (d.get("mediaType") as "video" | "image" | null) ?? undefined,
    overlay: d.get("overlay") != null ? Number(d.get("overlay")) : undefined,
    position: (d.get("position") as string | null) ?? undefined,
  };
}

/** The editor panel for one section: Content (texts per language), Background (photos, video) and Settings. */
function SectionEditor({ s, p, index }: { s: SectionView; p: Props; index: number }) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [lang, setLang] = useState<Locale>("en");
  const [text, setText] = useState(s.text);
  const fields = p.copy[s.type] ?? [];
  const hasBackground = s.type === "hero" || s.type in PHOTO_LABEL;
  const hasSettings = WITH_LIMIT.includes(s.type) || s.type === "destinations";
  const tabs: [Tab, string][] = [
    ["content", "Content"],
    ...(hasBackground ? ([["background", "Background"]] as [Tab, string][]) : []),
    ["settings", "Settings"],
  ];
  const [tab, setTab] = useState<Tab>("content");
  const formId = `section-${s.id}`;
  const remember = (form: HTMLFormElement) => {
    const d = new FormData(form);
    return {
      ...text,
      [lang]: Object.fromEntries(fields.map((f) => [f.name, String(d.get(`t_${f.name}`) ?? "")])),
    };
  };
  const required = fields.filter((f) => f.required);
  const status = (l: Locale) => {
    const v = text[l] ?? {};
    const filled = fields.filter((f) => (v[f.name] ?? "").trim()).length;
    if (required.length && required.every((f) => (v[f.name] ?? "").trim())) return "done";
    if (!required.length && filled) return "done";
    return filled ? "partial" : "empty";
  };
  return (
    <form
      id={formId}
      className="flex flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const all = remember(e.currentTarget);
        setText(all);
        start(async () =>
          setState(await saveSectionAction(s.id, { enabled: d.get("enabled") === "on", settings: settingsFrom(d), text: all })),
        );
      }}
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-admin-line bg-white/95 px-5 py-4 backdrop-blur">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-admin-muted uppercase">Section {index + 1}</p>
          <h2 className="font-display text-2xl text-admin-900">{s.label}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/en" target="_blank" rel="noreferrer" className={secondaryButton}>
            <ExternalLink aria-hidden className="size-4" /> Preview
          </a>
          {p.canEdit && (
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Saving…" : "Save"}
            </button>
          )}
        </div>
      </div>
      <div role="tablist" aria-label="Editor" className="flex gap-1 overflow-x-auto border-b border-admin-line px-5">
        {tabs.map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`${formId}-${k}`}
            aria-selected={tab === k}
            aria-controls={`${formId}-${k}-panel`}
            onClick={() => setTab(k)}
            className="-mb-px border-b-2 border-transparent px-3 py-3 text-sm font-medium text-admin-muted aria-selected:border-admin-teal aria-selected:text-admin-900"
          >
            {l}
          </button>
        ))}
      </div>
      <fieldset disabled={!p.canEdit} className="flex flex-col gap-5 p-5">
        <div role="tabpanel" id={`${formId}-content-panel`} aria-labelledby={`${formId}-content`} hidden={tab !== "content"} className="flex flex-col gap-4">
          <div role="tablist" aria-label="Language" className="flex flex-wrap gap-1.5">
            {locales.map((l) => {
              const st = status(l);
              return (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={lang === l}
                  onClick={(e) => {
                    setText(remember(e.currentTarget.form!));
                    setLang(l);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-admin-line px-3 py-1 text-sm aria-selected:border-admin-900 aria-selected:bg-admin-900 aria-selected:text-white"
                >
                  <span
                    aria-hidden
                    className={`size-2 rounded-full ${st === "done" ? "bg-success-600" : st === "partial" ? "bg-admin-gold" : "bg-grey-300"}`}
                  />
                  {localeInfo[l].englishName}
                  <span className="sr-only">{st === "done" ? "(complete)" : st === "partial" ? "(incomplete)" : "(empty)"}</span>
                </button>
              );
            })}
          </div>
          <div key={lang} className="grid gap-4 md:grid-cols-2">
            {fields.map((f) => (
              <label key={f.name} className={`flex flex-col gap-1 ${f.long ? "md:col-span-2" : ""}`}>
                <span className={labelText}>
                  {f.label}
                  {f.required && <span className="text-danger-600"> *</span>}
                </span>
                {f.long ? (
                  <textarea name={`t_${f.name}`} rows={4} maxLength={4000} defaultValue={text[lang]?.[f.name] ?? ""} lang={lang} dir={localeInfo[lang].dir} className={areaClass} />
                ) : (
                  <input name={`t_${f.name}`} maxLength={300} defaultValue={text[lang]?.[f.name] ?? ""} lang={lang} dir={localeInfo[lang].dir} className={inputClass} />
                )}
                {f.href && <span className={hintText}>A website path such as /tours.</span>}
              </label>
            ))}
            {fields.length === 0 && <p className={hintText}>This section has no texts of its own.</p>}
          </div>
          <p className={hintText}>A language without a heading hides this section in that language.</p>
        </div>
        {hasBackground && (
          <div role="tabpanel" id={`${formId}-background-panel`} aria-labelledby={`${formId}-background`} hidden={tab !== "background"}>
            {s.type === "hero" ? (
              <HeroMediaFields s={s} p={p} />
            ) : (
              <div className="max-w-md">
                <MediaPicker name="posterAssetId" label={PHOTO_LABEL[s.type]!} value={String(s.settings.posterAssetId ?? "")} library={p.images} disabled={!p.canEdit} />
              </div>
            )}
          </div>
        )}
        <div role="tabpanel" id={`${formId}-settings-panel`} aria-labelledby={`${formId}-settings`} hidden={tab !== "settings"} className="flex flex-col gap-5">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={s.enabled} /> Show this section on the homepage
          </label>
          {WITH_LIMIT.includes(s.type) && (
            <label className="flex max-w-40 flex-col gap-1">
              <span className={labelText}>How many to show</span>
              <input
                type="number"
                name="limit"
                min={1}
                max={12}
                defaultValue={Number(s.settings.limit ?? (s.type === "destinations" ? 8 : s.type === "featured_tours" ? 4 : 3))}
                className={inputClass}
              />
            </label>
          )}
          {(s.type === "featured_tours" || s.type === "featured_excursions") && <ProductPicker s={s} p={p} />}
          {s.type === "destinations" && (
            <fieldset className="flex flex-col gap-2">
              <legend className={labelText}>Destinations to show (none chosen shows every published destination, up to the number above)</legend>
              <div className="flex flex-wrap gap-3">
                {p.destinations.map((d) => (
                  <label key={d.key} className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" name="keys" value={d.key} defaultChecked={((s.settings.keys as string[]) ?? []).includes(d.key)} />
                    {d.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {!hasSettings && <p className={hintText}>Only visibility can be set for this section.</p>}
          {p.canEdit && (
            <div className="border-t border-admin-line pt-4">
              <button
                type="button"
                disabled={pending}
                className={dangerButton}
                onClick={() => confirm("Remove this section from the homepage?") && start(async () => setState(await removeSectionAction(s.id)))}
              >
                <Trash2 aria-hidden className="size-4" /> Remove section
              </button>
            </div>
          )}
        </div>
      </fieldset>
      <div className="px-5 pb-5">
        <Message state={state} />
      </div>
    </form>
  );
}

/** Homepage Builder workspace: section list on the left, the chosen section's editor on the right. */
export function HomepageBuilder(p: Props) {
  const [selected, setSelected] = useState<string | null>(p.sections[0]?.id ?? null);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const heroesOpen = selected === "page-heroes";
  const logoSlot = heroesOpen ? "heroes" : selected === "logo-header" ? "header" : selected === "logo-footer" ? "footer" : null;
  const current = p.sections.find((s) => s.id === selected) ?? p.sections[0];
  const index = current ? p.sections.indexOf(current) : -1;
  const toggle = (s: SectionView) =>
    start(async () =>
      setState(
        await saveSectionAction(s.id, {
          enabled: !s.enabled,
          settings: s.settings,
          text: s.text,
        }),
      ),
    );
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-admin-line bg-white shadow-card">
          <p className="border-b border-admin-line px-4 py-3 text-xs font-semibold tracking-[0.14em] text-admin-muted uppercase">Sections</p>
          <ol className="flex flex-col p-2">
            {p.sections.map((s, i) => (
              <li key={s.id}>
                <div className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 ${!logoSlot && current?.id === s.id ? "bg-admin-soft" : "hover:bg-admin-bg"}`}>
                  <GripVertical aria-hidden className="size-4 shrink-0 text-grey-400" />
                  <button type="button" onClick={() => setSelected(s.id)} aria-current={!logoSlot && current?.id === s.id} className="min-w-0 flex-1 py-1 text-start">
                    <span className={`block truncate text-sm font-medium ${s.enabled ? "text-admin-900" : "text-admin-muted line-through decoration-grey-400"}`}>
                      {i + 1}. {s.label}
                    </span>
                  </button>
                  {p.canEdit && (
                    <>
                      <button type="button" disabled={pending} onClick={() => toggle(s)} aria-label={`${s.enabled ? "Hide" : "Show"} ${s.label}`} title={s.enabled ? "Shown: click to hide" : "Hidden: click to show"} className="rounded-md p-1 text-admin-muted hover:bg-white hover:text-admin-900">
                        {s.enabled ? <Eye aria-hidden className="size-4 text-admin-teal" /> : <EyeOff aria-hidden className="size-4" />}
                      </button>
                      <button type="button" disabled={pending || i === 0} onClick={() => start(async () => setState(await moveSectionAction(s.id, "up")))} aria-label={`Move ${s.label} up`} className="rounded-md p-1 text-admin-muted hover:bg-white hover:text-admin-900 disabled:opacity-30">
                        <ArrowUp aria-hidden className="size-4" />
                      </button>
                      <button type="button" disabled={pending || i === p.sections.length - 1} onClick={() => start(async () => setState(await moveSectionAction(s.id, "down")))} aria-label={`Move ${s.label} down`} className="rounded-md p-1 text-admin-muted hover:bg-white hover:text-admin-900 disabled:opacity-30">
                        <ArrowDown aria-hidden className="size-4" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
            {(["header", "footer"] as const).map((w, i) => (
              <li key={w}>
                <div className={`flex items-center gap-1 rounded-xl px-2 py-1.5 ${selected === `logo-${w}` ? "bg-admin-soft" : "hover:bg-admin-bg"}`}>
                  <GripVertical aria-hidden className="size-4 shrink-0 text-transparent" />
                  <button type="button" onClick={() => setSelected(`logo-${w}`)} aria-current={selected === `logo-${w}`} className="min-w-0 flex-1 py-1 text-start">
                    <span className="block truncate text-sm font-medium text-admin-900">
                      {p.sections.length + i + 1}. {w === "header" ? "Header logo" : "Footer logo"}
                    </span>
                  </button>
                </div>
              </li>
            ))}
            <li>
              <div className={`flex items-center gap-1 rounded-xl px-2 py-1.5 ${heroesOpen ? "bg-admin-soft" : "hover:bg-admin-bg"}`}>
                <GripVertical aria-hidden className="size-4 shrink-0 text-transparent" />
                <button type="button" onClick={() => setSelected("page-heroes")} aria-current={heroesOpen} className="min-w-0 flex-1 py-1 text-start">
                  <span className="block truncate text-sm font-medium text-admin-900">{p.sections.length + 3}. Page banner photos</span>
                </button>
              </div>
            </li>
          </ol>
          {p.canEdit && p.addable.length > 0 && (
            <form
              className="flex items-end gap-2 border-t border-admin-line p-3"
              onSubmit={(e) => {
                e.preventDefault();
                const type = String(new FormData(e.currentTarget).get("type"));
                start(async () => setState(await addSectionAction(type)));
              }}
            >
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={labelText}>Add a section</span>
                <select name="type" className={inputClass}>
                  {p.addable.map((a) => (
                    <option key={a.type} value={a.type}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={pending} className={secondaryButton} aria-label="Add section">
                <Plus aria-hidden className="size-4" />
              </button>
            </form>
          )}
        </div>
        <Message state={state} />
      </aside>
      <section className="min-w-0 rounded-2xl border border-admin-line bg-white shadow-card">
        {heroesOpen ? (
          <PageHeroEditor number={p.sections.length + 3} slots={p.heroSlots} config={p.heroes} images={p.images} canEdit={p.canEdit} />
        ) : logoSlot && logoSlot !== "heroes" ? (
          <LogoEditor key={logoSlot} which={logoSlot} number={p.sections.length + (logoSlot === "header" ? 1 : 2)} config={p.logos} images={p.images} canEdit={p.canEdit} />
        ) : current ? (
          <SectionEditor key={current.id} s={current} p={p} index={index} />
        ) : (
          <p className={`${hintText} p-6`}>No sections yet. Add one on the left.</p>
        )}
      </section>
    </div>
  );
}

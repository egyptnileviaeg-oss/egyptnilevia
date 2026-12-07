"use client";

import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, ImagePlus, Plus, Star, Trash2, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { localeInfo, type Locale } from "@/i18n/config";
import type { GuideForEdit, GuideSection, GuideSectionType, GuideText } from "@/server/modules/cms/guides";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../../../action-state";
import { areaClass, hintText, inputClass, labelText, Message, primaryButton, secondaryButton, smallButton } from "../../../form-bits";
import { MediaPicker } from "../../MediaPicker";
import { saveGuideGalleryAction, saveGuideSettingsAction, saveGuideTextAction } from "../actions";

type Option = { id: string; label: string };
type Props = {
  g: GuideForEdit;
  lang: Locale;
  sectionTypes: Record<GuideSectionType, { label: string; items: boolean }>;
  products: Option[];
  destinations: Option[];
  images: PickerMedia[];
  canEdit: boolean;
  canPublish: boolean;
  canUpload: boolean;
};

const TABS = ["Content", "Sections", "Photos", "Experiences", "SEO", "Settings"] as const;
type Tab = (typeof TABS)[number];

const empty = (g: GuideForEdit, lang: Locale): GuideText => ({
  title: g.destination.names[lang] ?? g.destination.names.en ?? g.destination.key,
  slug: "",
  excerpt: "",
  intro: "",
  sections: (g.texts.en?.sections ?? []).map((s) => ({ ...s, heading: "", body: "", items: s.items.map(() => ({ title: "", text: "", assetId: "" })) })),
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  noindex: false,
  status: "DRAFT",
  publishedAt: null,
  updatedAt: "",
});

/**
 * Tabbed city-guide editor (D-064). Content, sections and SEO of the chosen language are one form state
 * saved together; photos and settings are shared by every language and saved on their own.
 */
export function GuideEditor(p: Props) {
  const [tab, setTab] = useState<Tab>("Content");
  const [text, setText] = useState<GuideText>(p.g.texts[p.lang] ?? empty(p.g, p.lang));
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const exists = !!p.g.texts[p.lang];
  const live = text.status === "PUBLISHED";
  const set = <K extends keyof GuideText>(k: K, v: GuideText[K]) => setText((t) => ({ ...t, [k]: v }));
  const payload = () => ({ ...text });
  const save = (publish?: boolean) =>
    start(async () => {
      const r = await saveGuideTextAction(p.g.id, p.lang, payload(), publish);
      setState(r);
      if (r.status === "success" && publish !== undefined) set("status", publish ? "PUBLISHED" : "DRAFT");
    });
  const dir = localeInfo[p.lang].dir;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div role="tablist" aria-label="Guide editor" className="flex flex-wrap gap-1 rounded-xl border border-admin-line bg-white p-1 shadow-card">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-grey-600 aria-selected:bg-admin-900 aria-selected:text-white"
            >
              {t}
            </button>
          ))}
        </div>
        <fieldset disabled={!p.canEdit} className="min-w-0">
          {tab === "Content" && (
            <Card title={`Basic content · ${localeInfo[p.lang].englishName}`}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Guide title">
                  <input value={text.title} onChange={(e) => set("title", e.target.value)} maxLength={200} dir={dir} className={inputClass} />
                </Field>
                <Field label="URL slug" hint={`/${p.lang}/travel-guide/${text.slug || "…"} · empty = made from the title`}>
                  <input value={text.slug} onChange={(e) => set("slug", e.target.value)} maxLength={200} className={inputClass} />
                </Field>
                <Field label="Short introduction (cards and hero)" wide>
                  <textarea value={text.excerpt} onChange={(e) => set("excerpt", e.target.value)} rows={2} maxLength={600} dir={dir} className={areaClass} />
                </Field>
                <Field label="Main description (opening paragraph)" wide>
                  <textarea value={text.intro} onChange={(e) => set("intro", e.target.value)} rows={6} maxLength={5000} dir={dir} className={areaClass} />
                </Field>
              </div>
              <p className={hintText}>
                Destination: <strong>{p.g.destination.names.en ?? p.g.destination.key}</strong> · Country: Egypt
              </p>
            </Card>
          )}
          {tab === "Sections" && <SectionsBuilder p={p} sections={text.sections} onChange={(v) => set("sections", v)} dir={dir} />}
          {tab === "SEO" && (
            <Card title={`SEO · ${localeInfo[p.lang].englishName}`}>
              <Field label={`SEO title (${text.seoTitle.length}/70 recommended)`} hint="Empty uses “{City} Travel Guide”.">
                <input value={text.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={160} dir={dir} className={inputClass} />
              </Field>
              <Field label={`SEO description (${text.seoDescription.length}/160 recommended)`} hint="Empty uses the short introduction.">
                <textarea value={text.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} rows={3} maxLength={320} dir={dir} className={areaClass} />
              </Field>
              <Field label="Canonical URL (optional)" hint="Only when another page is the original. Must start with https://">
                <input value={text.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} maxLength={500} className={inputClass} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={text.noindex} onChange={(e) => set("noindex", e.target.checked)} /> Hide this language from search engines (noindex)
              </label>
              <div className="rounded-xl border border-admin-line bg-admin-soft/50 p-4">
                <p className="text-xs text-grey-500">Search preview</p>
                <p className="mt-1 truncate text-[1.05rem] text-[#1a0dab]">{text.seoTitle || `${text.title}`}</p>
                <p className="truncate text-xs text-[#006621]">egyptnilevia.com/{p.lang}/travel-guide/{text.slug}</p>
                <p className="mt-1 line-clamp-2 text-sm text-grey-600">{text.seoDescription || text.excerpt || "Add a description."}</p>
              </div>
              <p className={hintText}>The social sharing image is chosen on the Settings tab (shared by every language).</p>
            </Card>
          )}
        </fieldset>
        {tab === "Photos" && <Gallery p={p} />}
        {tab === "Experiences" && <Relations p={p} />}
        {tab === "Settings" && <Settings p={p} />}
        {["Content", "Sections", "SEO"].includes(tab) && p.canEdit && (
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-admin-line bg-white/95 p-3 shadow-lift backdrop-blur">
            <button type="button" disabled={pending} onClick={() => save()} className={primaryButton}>
              {pending ? "Saving…" : live ? "Save changes (live)" : "Save draft"}
            </button>
            {p.canPublish &&
              (live ? (
                <button type="button" disabled={pending} onClick={() => save(false)} className={secondaryButton}>
                  Unpublish {localeInfo[p.lang].englishName}
                </button>
              ) : (
                <button type="button" disabled={pending} onClick={() => save(true)} className={secondaryButton}>
                  Save and publish {localeInfo[p.lang].englishName}
                </button>
              ))}
            {exists && (
              <a href={`/dashboard/content/guides/${p.g.id}/preview?lang=${p.lang}`} target="_blank" className={secondaryButton}>
                Preview
              </a>
            )}
            <Message state={state} />
          </div>
        )}
      </div>
      <aside className="flex flex-col gap-4">
        <Card title="Publishing">
          <p className="text-sm">
            Guide: <strong>{p.g.status.toLowerCase()}</strong>
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {Object.entries(p.g.texts).map(([l, t]) => (
              <li key={l} className="flex justify-between gap-2">
                <span>{localeInfo[l as Locale].englishName}</span>
                <span className={t!.status === "PUBLISHED" ? "text-success-600" : "text-grey-500"}>{t!.status === "PUBLISHED" ? "Published" : "Draft"}</span>
              </li>
            ))}
          </ul>
          <p className={hintText}>Publishing one language never publishes another. Drafts are never public.</p>
        </Card>
      </aside>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-admin-line bg-white p-5 shadow-card">
      <h2 className="font-semibold text-admin-900">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 ${wide ? "md:col-span-2" : ""}`}>
      <span className={labelText}>{label}</span>
      {children}
      {hint && <span className="text-xs text-grey-500">{hint}</span>}
    </label>
  );
}

// ───────────── Sections ─────────────

function SectionsBuilder({ p, sections, onChange, dir }: { p: Props; sections: GuideSection[]; onChange: (v: GuideSection[]) => void; dir: "ltr" | "rtl" }) {
  const [adding, setAdding] = useState<GuideSectionType>("attractions");
  const upd = (i: number, v: Partial<GuideSection>) => onChange(sections.map((s, n) => (n === i ? { ...s, ...v } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className={hintText}>
        Build the guide from blocks. Empty or hidden blocks never appear on the website. Lists (attractions, food, tips, FAQs…) use repeatable items.
      </p>
      {sections.map((s, i) => {
        const def = p.sectionTypes[s.type];
        return (
          <section key={s.id} className={`rounded-2xl border bg-white shadow-card ${s.visible ? "border-admin-line" : "border-dashed border-grey-300 opacity-75"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-admin-line px-4 py-2.5">
              <span className="text-sm font-semibold text-admin-900">
                {i + 1}. {def.label}
              </span>
              {!s.visible && <span className="rounded bg-grey-100 px-1.5 text-xs text-grey-500">hidden</span>}
              <span className="ms-auto flex gap-1">
                <button type="button" className={smallButton} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-3.5" />
                </button>
                <button type="button" className={smallButton} aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="size-3.5" />
                </button>
                <button type="button" className={smallButton} aria-label={s.visible ? "Hide" : "Show"} onClick={() => upd(i, { visible: !s.visible })}>
                  {s.visible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
                <button
                  type="button"
                  className={smallButton}
                  aria-label="Duplicate"
                  onClick={() => onChange([...sections.slice(0, i + 1), { ...s, id: newId(), items: s.items.map((x) => ({ ...x })) }, ...sections.slice(i + 1)])}
                >
                  <Copy className="size-3.5" />
                </button>
                <button
                  type="button"
                  className={smallButton}
                  aria-label="Delete"
                  onClick={() => confirm("Delete this section?") && onChange(sections.filter((_, n) => n !== i))}
                >
                  <Trash2 className="size-3.5 text-danger-600" />
                </button>
              </span>
            </div>
            <div className="grid gap-3 p-4">
              <Field label="Heading (optional: a default heading is used when empty)">
                <input value={s.heading} onChange={(e) => upd(i, { heading: e.target.value })} maxLength={200} dir={dir} className={inputClass} />
              </Field>
              {s.type === "video" ? (
                <Field label="YouTube or Vimeo link">
                  <input value={s.videoUrl} onChange={(e) => upd(i, { videoUrl: e.target.value })} maxLength={500} className={inputClass} />
                </Field>
              ) : (
                <Field label={s.type === "gallery" ? "Text above the gallery (optional; photos come from the Photos tab)" : "Text (blank line = new paragraph)"}>
                  <textarea value={s.body} onChange={(e) => upd(i, { body: e.target.value })} rows={s.type === "gallery" ? 2 : 5} maxLength={20000} dir={dir} className={areaClass} />
                </Field>
              )}
              {def.items && (
                <div className="flex flex-col gap-2">
                  <span className={labelText}>Items</span>
                  {s.items.map((it, k) => (
                    <div key={k} className="grid gap-2 rounded-xl bg-admin-soft/60 p-3 md:grid-cols-[1fr_2fr_auto]">
                      <input
                        aria-label={`Item ${k + 1} title`}
                        placeholder={s.type === "faq" ? "Question" : "Title"}
                        value={it.title}
                        onChange={(e) => upd(i, { items: s.items.map((x, n) => (n === k ? { ...x, title: e.target.value } : x)) })}
                        maxLength={200}
                        dir={dir}
                        className={inputClass}
                      />
                      <textarea
                        aria-label={`Item ${k + 1} text`}
                        placeholder={s.type === "faq" ? "Answer" : "Description"}
                        value={it.text}
                        onChange={(e) => upd(i, { items: s.items.map((x, n) => (n === k ? { ...x, text: e.target.value } : x)) })}
                        rows={2}
                        maxLength={3000}
                        dir={dir}
                        className={areaClass}
                      />
                      <span className="flex gap-1 self-start">
                        <button
                          type="button"
                          className={smallButton}
                          aria-label="Move item up"
                          disabled={k === 0}
                          onClick={() => {
                            const items = [...s.items];
                            [items[k - 1], items[k]] = [items[k]!, items[k - 1]!];
                            upd(i, { items });
                          }}
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button type="button" className={smallButton} aria-label="Remove item" onClick={() => upd(i, { items: s.items.filter((_, n) => n !== k) })}>
                          <Trash2 className="size-3.5 text-danger-600" />
                        </button>
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    className={`${smallButton} self-start`}
                    onClick={() => upd(i, { items: [...s.items, { title: "", text: "", assetId: "" }] })}
                  >
                    <Plus className="size-3.5" /> Add item
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      })}
      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-dashed border-admin-line bg-white p-4">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Add content section</span>
          <select value={adding} onChange={(e) => setAdding(e.target.value as GuideSectionType)} className={inputClass}>
            {Object.entries(p.sectionTypes).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={secondaryButton}
          onClick={() => onChange([...sections, { id: newId(), type: adding, heading: "", body: "", items: [], videoUrl: "", visible: true }])}
        >
          <Plus className="size-4" /> Add section
        </button>
      </div>
    </div>
  );
}

// ───────────── Photos ─────────────

type Photo = { assetId: string; url: string; filename: string; isCover: boolean; text: Partial<Record<Locale, { caption?: string; alt?: string }>> };

async function uploadOne(file: File): Promise<{ id: string; url: string }> {
  const body = new FormData();
  body.set("file", file);
  const res = await fetch("/api/media/upload", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: string };
  if (!res.ok || !json.id) throw new Error(`${file.name}: ${json.error ?? "upload failed"}`);
  return { id: json.id, url: json.url ?? URL.createObjectURL(file) };
}

function Gallery({ p }: { p: Props }) {
  const [photos, setPhotos] = useState<Photo[]>(p.g.media);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lang = p.lang;
  const commit = (next: Photo[]) => {
    setPhotos(next);
    start(async () =>
      setState(await saveGuideGalleryAction(p.g.id, next.map((x) => ({ assetId: x.assetId, isCover: x.isCover, text: x.text })))),
    );
  };
  const add = (list: { id: string; url: string; filename: string }[]) => {
    const known = new Set(photos.map((x) => x.assetId));
    const fresh = list.filter((x) => !known.has(x.id)).map((x) => ({ assetId: x.id, url: x.url, filename: x.filename, isCover: false, text: {} }));
    if (fresh.length) commit([...photos, ...fresh].map((x, i, all) => ({ ...x, isCover: all.some((y) => y.isCover) ? x.isCover : i === 0 })));
  };
  const setText = (i: number, k: "caption" | "alt", v: string) =>
    setPhotos((ps) => ps.map((x, n) => (n === i ? { ...x, text: { ...x.text, [lang]: { ...x.text[lang], [k]: v } } } : x)));
  return (
    <Card title="Hero image and gallery">
      <p className={hintText}>
        The photo marked as hero opens the guide; all photos form its gallery (add an “Image gallery” section to show them in the text). Removing a photo here never deletes it from the media library. Captions and alt text are for {localeInfo[lang].englishName}.
      </p>
      {p.canEdit && (
        <div className="flex flex-wrap gap-2">
          {p.canUpload && (
            <>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                hidden
                onChange={async (e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (!files.length) return;
                  setBusy(true);
                  const done: { id: string; url: string; filename: string }[] = [];
                  const errors: string[] = [];
                  for (const f of files) {
                    try {
                      const r = await uploadOne(f);
                      done.push({ ...r, filename: f.name });
                    } catch (err) {
                      errors.push((err as Error).message);
                    }
                  }
                  setBusy(false);
                  add(done);
                  if (errors.length) setState({ status: "error", message: errors.join(" · ") });
                }}
              />
              <button type="button" className={primaryButton} disabled={busy} onClick={() => input.current?.click()}>
                <Upload className="size-4" /> {busy ? "Uploading…" : "Upload photos"}
              </button>
            </>
          )}
          <button type="button" className={secondaryButton} onClick={() => setPick((v) => !v)}>
            <ImagePlus className="size-4" /> Choose from media library
          </button>
        </div>
      )}
      {pick && (
        <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto rounded-xl border border-admin-line p-2 sm:grid-cols-5 lg:grid-cols-7">
          {p.images.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="block aspect-square w-full overflow-hidden rounded-lg ring-admin-teal hover:ring-2 disabled:opacity-40"
                disabled={photos.some((x) => x.assetId === m.id)}
                onClick={() => add([{ id: m.id, url: m.thumbUrl, filename: m.filename }])}
                title={m.filename}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.thumbUrl} alt={m.filename} className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-admin-line p-6 text-center text-sm text-grey-500">No photos yet.</p>
      ) : (
        <ol className="grid gap-3 md:grid-cols-2">
          {photos.map((x, i) => (
            <li key={x.assetId} className={`flex gap-3 rounded-xl border p-3 ${x.isCover ? "border-admin-gold bg-[#fbf8f2]" : "border-admin-line"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.url} alt="" className="size-24 shrink-0 rounded-lg object-cover" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <input aria-label="Caption" placeholder="Caption" value={x.text[lang]?.caption ?? ""} onChange={(e) => setText(i, "caption", e.target.value)} maxLength={300} className={`${inputClass} h-8`} disabled={!p.canEdit} />
                <input aria-label="Alt text" placeholder="Alt text (describe the photo)" value={x.text[lang]?.alt ?? ""} onChange={(e) => setText(i, "alt", e.target.value)} maxLength={300} className={`${inputClass} h-8`} disabled={!p.canEdit} />
                {p.canEdit && (
                  <span className="flex flex-wrap gap-1">
                    <button type="button" className={smallButton} disabled={x.isCover} onClick={() => commit(photos.map((y, n) => ({ ...y, isCover: n === i })))}>
                      <Star className={`size-3.5 ${x.isCover ? "fill-admin-gold text-admin-gold" : ""}`} /> {x.isCover ? "Hero" : "Set as hero"}
                    </button>
                    <button type="button" className={smallButton} aria-label="Move earlier" disabled={i === 0} onClick={() => { const n = [...photos]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; commit(n); }}>
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button type="button" className={smallButton} aria-label="Move later" disabled={i === photos.length - 1} onClick={() => { const n = [...photos]; [n[i + 1], n[i]] = [n[i]!, n[i + 1]!]; commit(n); }}>
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button type="button" className={smallButton} aria-label="Remove from guide" onClick={() => { const n = photos.filter((_, k) => k !== i); commit(n.map((y, k) => ({ ...y, isCover: n.some((z) => z.isCover) ? y.isCover : k === 0 }))); }}>
                      <Trash2 className="size-3.5 text-danger-600" />
                    </button>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {p.canEdit && photos.length > 0 && (
        <button type="button" className={`${secondaryButton} self-start`} disabled={pending} onClick={() => commit(photos)}>
          {pending ? "Saving…" : "Save captions and alt text"}
        </button>
      )}
      <Message state={state} />
    </Card>
  );
}

// ───────────── Relations and settings ─────────────

function OrderedPicker({ label, options, value, onChange, disabled }: { label: string; options: Option[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [add, setAdd] = useState("");
  const name = (id: string) => options.find((o) => o.id === id)?.label ?? "(removed)";
  return (
    <div className="flex flex-col gap-2">
      <span className={labelText}>{label}</span>
      <ol className="flex flex-col gap-1">
        {value.map((id, i) => (
          <li key={id} className="flex items-center gap-2 rounded-lg border border-admin-line px-3 py-1.5 text-sm">
            <span className="flex-1">
              {i + 1}. {name(id)}
            </span>
            <button type="button" className={smallButton} aria-label="Move up" disabled={disabled || i === 0} onClick={() => { const n = [...value]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; onChange(n); }}>
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" className={smallButton} aria-label="Remove" disabled={disabled} onClick={() => onChange(value.filter((x) => x !== id))}>
              <Trash2 className="size-3.5 text-danger-600" />
            </button>
          </li>
        ))}
      </ol>
      <span className="flex gap-2">
        <select value={add} onChange={(e) => setAdd(e.target.value)} className={`${inputClass} flex-1`} disabled={disabled} aria-label={`Add to ${label}`}>
          <option value="">Search and select…</option>
          {options
            .filter((o) => !value.includes(o.id))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
        </select>
        <button type="button" className={smallButton} disabled={disabled || !add} onClick={() => { onChange([...value, add]); setAdd(""); }}>
          <Plus className="size-3.5" /> Add
        </button>
      </span>
    </div>
  );
}

function useSettings(p: Props) {
  const [s, setS] = useState({
    isFeatured: p.g.isFeatured,
    sortOrder: p.g.sortOrder,
    ogAssetId: p.g.ogAssetId ?? "",
    relatedProductIds: p.g.relatedProductIds,
    relatedDestinationIds: p.g.relatedDestinationIds,
  });
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const save = (next = s) => start(async () => setState(await saveGuideSettingsAction(p.g.id, next)));
  return { s, setS, state, pending, save };
}

function Relations({ p }: { p: Props }) {
  const { s, setS, state, pending, save } = useSettings(p);
  return (
    <Card title="Related tours, excursions and destinations">
      <p className={hintText}>
        Chosen experiences appear first, in this order; the destination’s own published tours and excursions follow automatically. Only existing records are linked.
      </p>
      <OrderedPicker label="Related tours and excursions" options={p.products} value={s.relatedProductIds} onChange={(v) => setS({ ...s, relatedProductIds: v })} disabled={!p.canEdit} />
      <OrderedPicker
        label="Related destinations"
        options={p.destinations.filter((d) => d.id !== p.g.destination.id)}
        value={s.relatedDestinationIds}
        onChange={(v) => setS({ ...s, relatedDestinationIds: v })}
        disabled={!p.canEdit}
      />
      {p.canEdit && (
        <button type="button" className={`${primaryButton} self-start`} disabled={pending} onClick={() => save()}>
          {pending ? "Saving…" : "Save relations"}
        </button>
      )}
      <Message state={state} />
    </Card>
  );
}

function Settings({ p }: { p: Props }) {
  const { s, setS, state, pending, save } = useSettings(p);
  return (
    <Card title="Guide settings (all languages)">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={s.isFeatured} disabled={!p.canEdit} onChange={(e) => setS({ ...s, isFeatured: e.target.checked })} /> Featured guide (shown first on the Travel Guide page)
      </label>
      <Field label="Order in lists">
        <input type="number" min={0} max={10000} value={s.sortOrder} disabled={!p.canEdit} onChange={(e) => setS({ ...s, sortOrder: Number(e.target.value) })} className={`${inputClass} w-32`} />
      </Field>
      <div className="max-w-sm">
        <MediaPicker
          name="ogAssetId"
          label="Social sharing image (empty = hero photo)"
          value={s.ogAssetId}
          library={p.images}
          disabled={!p.canEdit}
          onChange={(id) => setS({ ...s, ogAssetId: id })}
        />
      </div>
      {p.canEdit && (
        <button type="button" className={`${primaryButton} self-start`} disabled={pending} onClick={() => save()}>
          {pending ? "Saving…" : "Save settings"}
        </button>
      )}
      <Message state={state} />
      <p className={`${hintText} border-t border-admin-line pt-3`}>
        Publish, unpublish, archive or delete the whole guide from the actions menu on the Travel Guides list.
      </p>
    </Card>
  );
}

function newId() {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

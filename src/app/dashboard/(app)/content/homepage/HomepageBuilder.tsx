"use client";

import { useState, useTransition } from "react";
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
import { addSectionAction, moveSectionAction, removeSectionAction, saveSectionAction } from "./actions";

type CopyField = { name: string; label: string; long?: boolean; required?: boolean; href?: boolean };
type Props = {
  sections: SectionView[];
  copy: Record<string, CopyField[]>;
  addable: { type: string; label: string }[];
  destinations: { key: string; name: string }[];
  images: PickerMedia[];
  videos: PickerMedia[];
  canEdit: boolean;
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

function SectionForm({ s, p }: { s: SectionView; p: Props }) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [lang, setLang] = useState<Locale>("en");
  const [text, setText] = useState(s.text);
  const fields = p.copy[s.type] ?? [];
  const remember = (form: HTMLFormElement) => {
    const d = new FormData(form);
    return {
      ...text,
      [lang]: Object.fromEntries(fields.map((f) => [f.name, String(d.get(`t_${f.name}`) ?? "")])),
    };
  };
  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const all = remember(e.currentTarget);
        setText(all);
        const settings = {
          limit: d.get("limit") ? Number(d.get("limit")) : undefined,
          keys: d.getAll("keys").map(String),
          posterAssetId: String(d.get("posterAssetId") ?? "") || undefined,
          videoAssetId: String(d.get("videoAssetId") ?? "") || undefined,
          mobileAssetId: String(d.get("mobileAssetId") ?? "") || undefined,
          mediaType: (d.get("mediaType") as "video" | "image" | null) ?? undefined,
          overlay: d.get("overlay") != null ? Number(d.get("overlay")) : undefined,
          position: (d.get("position") as string | null) ?? undefined,
        };
        start(async () =>
          setState(
            await saveSectionAction(s.id, { enabled: d.get("enabled") === "on", settings, text: all }),
          ),
        );
      }}
    >
      <fieldset disabled={!p.canEdit} className="flex flex-col gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="enabled" defaultChecked={s.enabled} /> Show this section on the
          homepage
        </label>
        {s.type === "hero" && <HeroMediaFields s={s} p={p} />}
        {s.type in PHOTO_LABEL && (
          <div className="max-w-md">
            <MediaPicker
              name="posterAssetId"
              label={PHOTO_LABEL[s.type]!}
              value={String(s.settings.posterAssetId ?? "")}
              library={p.images}
              disabled={!p.canEdit}
            />
          </div>
        )}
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
        {s.type === "destinations" && (
          <fieldset className="flex flex-col gap-2">
            <legend className={labelText}>
              Destinations to show (none chosen shows every published destination, up to the number above)
            </legend>
            <div className="flex flex-wrap gap-3">
              {p.destinations.map((d) => (
                <label key={d.key} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="keys"
                    value={d.key}
                    defaultChecked={((s.settings.keys as string[]) ?? []).includes(d.key)}
                  />
                  {d.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div role="tablist" aria-label="Language" className="flex flex-wrap gap-1">
          {locales.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              onClick={(e) => {
                setText(remember(e.currentTarget.form!));
                setLang(l);
              }}
              className="rounded-md border border-grey-300 px-2.5 py-1 text-sm aria-selected:border-admin-900 aria-selected:bg-admin-900 aria-selected:text-white"
            >
              {localeInfo[l].englishName}
            </button>
          ))}
        </div>
        <div key={lang} className="grid gap-4 md:grid-cols-2">
          {fields.map((f) => (
            <label key={f.name} className={`flex flex-col gap-1 ${f.long ? "md:col-span-2" : ""}`}>
              <span className={labelText}>{f.label}</span>
              {f.long ? (
                <textarea
                  name={`t_${f.name}`}
                  rows={3}
                  maxLength={4000}
                  defaultValue={text[lang]?.[f.name] ?? ""}
                  lang={lang}
                  dir={localeInfo[lang].dir}
                  className={areaClass}
                />
              ) : (
                <input
                  name={`t_${f.name}`}
                  maxLength={300}
                  defaultValue={text[lang]?.[f.name] ?? ""}
                  lang={lang}
                  dir={localeInfo[lang].dir}
                  className={inputClass}
                />
              )}
              {f.href && <span className={hintText}>A website path such as /tours.</span>}
            </label>
          ))}
        </div>
        <p className={hintText}>A language without a heading hides this section in that language.</p>
      </fieldset>
      <Message state={state} />
      {p.canEdit && (
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : "Save section"}
          </button>
          <button
            type="button"
            disabled={pending}
            className={dangerButton}
            onClick={() =>
              confirm("Remove this section from the homepage?") &&
              start(async () => setState(await removeSectionAction(s.id)))
            }
          >
            Remove section
          </button>
        </div>
      )}
    </form>
  );
}

export function HomepageBuilder(p: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      <Message state={state} />
      <ol className="flex flex-col gap-2">
        {p.sections.map((s, i) => (
          <li key={s.id} className="rounded-xl border border-grey-200 bg-white shadow-card">
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">
              <button
                type="button"
                aria-expanded={open === s.id}
                onClick={() => setOpen(open === s.id ? null : s.id)}
                className="flex-1 text-start text-sm font-medium text-admin-900"
              >
                {i + 1}. {s.label}
                <span className="ms-2 font-normal text-grey-500">{s.enabled ? "Shown" : "Hidden"}</span>
              </button>
              {p.canEdit && (
                <>
                  <button
                    type="button"
                    className={smallButton}
                    disabled={pending || i === 0}
                    aria-label={`Move ${s.label} up`}
                    onClick={() => start(async () => setState(await moveSectionAction(s.id, "up")))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    disabled={pending || i === p.sections.length - 1}
                    aria-label={`Move ${s.label} down`}
                    onClick={() => start(async () => setState(await moveSectionAction(s.id, "down")))}
                  >
                    ↓
                  </button>
                </>
              )}
            </div>
            {open === s.id && (
              <div className="border-t border-grey-200">
                <SectionForm s={s} p={p} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {p.canEdit && p.addable.length > 0 && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const type = String(new FormData(e.currentTarget).get("type"));
            start(async () => setState(await addSectionAction(type)));
          }}
        >
          <label className="flex flex-col gap-1">
            <span className={labelText}>Add a section</span>
            <select name="type" className={inputClass}>
              {p.addable.map((a) => (
                <option key={a.type} value={a.type}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={pending} className={secondaryButton}>
            Add
          </button>
        </form>
      )}
    </div>
  );
}

"use client";

import { useId, useState, useTransition } from "react";
import { localeInfo, locales, type Locale } from "@/i18n/config";
import type { CollectionView, Field, Item } from "@/server/modules/cms/collections";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../action-state";
import {
  areaClass,
  dangerButton,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  secondaryButton,
} from "../form-bits";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useToast } from "@/components/ui/Feedback";
import { deleteItemAction, moveItemAction, saveItemAction } from "./actions";
import { GalleryUploader } from "./GalleryUploader";
import { MediaPicker } from "./MediaPicker";

type Media = { images: PickerMedia[]; videos: PickerMedia[] };

function Input({ f, value, disabled, lang }: { f: Field; value: string; disabled: boolean; lang?: Locale }) {
  const id = useId();
  const dir = lang === "ar" ? "rtl" : undefined;
  const common = { id, name: f.name, defaultValue: value, disabled, maxLength: f.max, lang, dir };
  let control;
  if (f.type === "textarea") control = <textarea {...common} rows={4} className={areaClass} />;
  else if (f.type === "select")
    control = (
      <select {...common} className={inputClass}>
        {f.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  else if (f.type === "checkbox")
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name={f.name}
          value="true"
          defaultChecked={value === "true"}
          disabled={disabled}
        />
        {f.label}
      </label>
    );
  else
    control = (
      <input
        {...common}
        type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
        min={f.type === "number" ? 0 : undefined}
        className={inputClass}
      />
    );
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelText}>
        {f.label}
      </label>
      {control}
      {f.hint && <span className={hintText}>{f.hint}</span>}
    </div>
  );
}

function ItemForm({
  view,
  item,
  media,
  path,
  onDone,
}: {
  view: CollectionView;
  item: Item | null;
  media: Media;
  path: string;
  onDone: () => void;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [lang, setLang] = useState<Locale>("en");
  const [text, setText] = useState(item?.text ?? {});
  const disabled = !view.canEdit || (!view.canPublish && item?.values.status === "PUBLISHED");
  const statusField = view.fields.find((f) => f.name === "status");
  const fields =
    view.canPublish || !statusField
      ? view.fields
      : view.fields.map((f) =>
          f.name === "status" ? { ...f, options: f.options?.filter((o) => o.value !== "PUBLISHED") } : f,
        );
  const remember = (form: HTMLFormElement) => {
    const entry: Record<string, string> = {};
    for (const f of view.localized) entry[f.name] = String(new FormData(form).get(`t_${f.name}`) ?? "");
    return { ...text, [lang]: entry };
  };
  return (
    <form
      className="flex flex-col gap-4 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const values: Record<string, string> = {};
        for (const f of view.fields)
          values[f.name] =
            f.type === "checkbox"
              ? String(data.get(f.name) === "true")
              : f.type === "gallery" || f.type === "videos"
                ? data.getAll(f.name).map(String).join(",")
                : String(data.get(f.name) ?? "");
        const allText = remember(form);
        setText(allText);
        start(async () => {
          const r = await saveItemAction(view.name, item?.id ?? null, { values, text: allText }, path);
          setState(r);
          if (r.status === "success" && !item) onDone();
        });
      }}
    >
      <fieldset disabled={disabled} className="grid gap-4 md:grid-cols-2">
        {fields.map((f) =>
          f.type === "gallery" || f.type === "videos" ? (
            <div key={f.name} className="md:col-span-2">
              <GalleryUploader
                name={f.name}
                label={f.label}
                hint={f.hint}
                kind={f.type === "videos" ? "video" : "image"}
                max={f.type === "videos" ? 10 : 200}
                disabled={disabled}
                value={(item?.values[f.name] ?? "")
                  .split(",")
                  .filter(Boolean)
                  .map((id) => {
                    const m = (f.type === "videos" ? media.videos : media.images).find((x) => x.id === id);
                    return { id, url: m?.thumbUrl ?? "", name: m?.filename };
                  })}
              />
            </div>
          ) : f.type === "image" || f.type === "video" ? (
            <div key={f.name} className="md:col-span-2">
              <MediaPicker
                name={f.name}
                label={f.label}
                value={item?.values[f.name] ?? ""}
                library={f.type === "image" ? media.images : media.videos}
                kind={f.type}
                disabled={disabled}
              />
            </div>
          ) : (
            <div key={f.name} className={f.type === "textarea" ? "md:col-span-2" : undefined}>
              <Input
                f={f}
                value={
                  item?.values[f.name] ?? (f.name === "visible" ? "true" : (f.options?.[0]?.value ?? ""))
                }
                disabled={disabled}
              />
            </div>
          ),
        )}
      </fieldset>
      {view.localized.length > 0 && (
        <div className="flex flex-col gap-3">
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
                {text[l] && Object.values(text[l]!).some(Boolean) ? " ✓" : ""}
              </button>
            ))}
          </div>
          <fieldset key={lang} disabled={disabled} className="grid gap-4 md:grid-cols-2">
            {view.localized.map((f) => (
              <div key={f.name} className={f.type === "textarea" ? "md:col-span-2" : undefined}>
                <Input
                  f={{ ...f, name: `t_${f.name}`, label: f.label }}
                  value={text[lang]?.[f.name] ?? ""}
                  disabled={disabled}
                  lang={lang}
                />
              </div>
            ))}
          </fieldset>
        </div>
      )}
      <Message state={state} />
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : item ? "Save" : "Add"}
          </button>
          {item && (
            <button
              type="button"
              disabled={pending}
              className={dangerButton}
              onClick={() => {
                if (!confirm("Delete this item? This cannot be undone.")) return;
                start(async () => {
                  const r = await deleteItemAction(view.name, item.id, path);
                  setState(r);
                });
              }}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </form>
  );
}

export function CollectionEditor({
  view,
  media,
  path,
}: {
  view: CollectionView;
  media: Media;
  path: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [moving, startMove] = useTransition();
  const { notify } = useToast();
  const ordered = view.canEdit && view.fields.some((f) => f.name === "sortOrder");
  const move = (id: string, direction: "up" | "down") =>
    startMove(async () => {
      const r = await moveItemAction(view.name, id, direction, path);
      if (r.status !== "idle") notify(r.message, r.status === "error" ? "error" : "success");
    });
  return (
    <div className="flex flex-col gap-4">
      {view.canEdit && (
        <div>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setAdding(!adding)}
            aria-expanded={adding}
          >
            {adding ? "Cancel" : "Add new"}
          </button>
        </div>
      )}
      {adding && (
        <ItemForm view={view} item={null} media={media} path={path} onDone={() => setAdding(false)} />
      )}
      {view.items.length === 0 ? (
        <p className={hintText}>Nothing here yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {view.items.map((it) => (
            <li key={it.id} className="rounded-xl border border-grey-200 bg-white shadow-card">
              <div className="flex items-center">
                <button
                  type="button"
                  aria-expanded={open === it.id}
                  onClick={() => setOpen(open === it.id ? null : it.id)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-start text-sm"
                >
                  <span className="font-medium text-admin-900">{it.summary}</span>
                  <span className="text-grey-500">
                    {it.values.status === "PUBLISHED"
                      ? "Published"
                      : it.values.status === "DRAFT"
                        ? "Draft"
                        : ""}
                    {it.values.visible === "false" ? "Hidden" : ""}
                  </span>
                </button>
                {ordered && (
                  <span className="flex shrink-0 gap-1 pe-2">
                    <button
                      type="button"
                      disabled={moving}
                      aria-label={`Move ${it.summary} earlier`}
                      onClick={() => move(it.id, "up")}
                      className="rounded-md p-1.5 text-grey-700 hover:bg-grey-100 disabled:opacity-50"
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={moving}
                      aria-label={`Move ${it.summary} later`}
                      onClick={() => move(it.id, "down")}
                      className="rounded-md p-1.5 text-grey-700 hover:bg-grey-100 disabled:opacity-50"
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </button>
                  </span>
                )}
              </div>
              {open === it.id && (
                <div className="border-t border-grey-200 p-2">
                  <ItemForm view={view} item={it} media={media} path={path} onDone={() => setOpen(null)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

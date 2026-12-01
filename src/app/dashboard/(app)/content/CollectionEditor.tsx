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
import { deleteItemAction, saveItemAction } from "./actions";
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
      className="flex flex-col gap-4 rounded-[6px] border border-grey-200 bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const values: Record<string, string> = {};
        for (const f of view.fields)
          values[f.name] =
            f.type === "checkbox" ? String(data.get(f.name) === "true") : String(data.get(f.name) ?? "");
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
          f.type === "image" || f.type === "video" ? (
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
                className="rounded-[4px] border border-grey-300 px-2.5 py-1 text-sm aria-selected:border-navy-900 aria-selected:bg-navy-900 aria-selected:text-white"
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
            <li key={it.id} className="rounded-[6px] border border-grey-200 bg-white">
              <button
                type="button"
                aria-expanded={open === it.id}
                onClick={() => setOpen(open === it.id ? null : it.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-sm"
              >
                <span className="font-medium text-navy-900">{it.summary}</span>
                <span className="text-grey-500">
                  {it.values.status === "PUBLISHED"
                    ? "Published"
                    : it.values.status === "DRAFT"
                      ? "Draft"
                      : ""}
                  {it.values.visible === "false" ? "Hidden" : ""}
                </span>
              </button>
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

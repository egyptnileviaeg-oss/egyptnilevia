"use client";

import { useState, useTransition } from "react";
import { localeInfo, locales } from "@/i18n/config";
import type { ActionState } from "../action-state";
import { dangerButton, hintText, inputClass, labelText, Message, primaryButton } from "../form-bits";
import { deleteCategoryAction, saveCategoryAction } from "../destinations/actions";
import { MediaPicker } from "../content/MediaPicker";
import type { PickerMedia } from "@/server/modules/media/library";

type Category = {
  id: string;
  key: string;
  sortOrder: number;
  appliesTo: string[];
  products: number;
  coverAssetId: string | null;
  shown: boolean;
  names: Record<string, { name: string; status: string; description: string }>;
};

export function CategoryForm({
  c,
  canEdit,
  canPublish,
  canDelete,
  images = [],
}: {
  c?: Category;
  images?: PickerMedia[];
  canEdit: boolean;
  canPublish: boolean;
  canDelete: boolean;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const prefix = c?.id ?? "new";
  return (
    <form
      aria-label={c ? `Category ${c.names.en?.name ?? c.key}` : "New category"}
      className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const form = e.currentTarget;
        const names = Object.fromEntries(
          locales.map((l) => [
            l,
            {
              name: String(f.get(`name-${l}`) ?? ""),
              description: String(f.get(`desc-${l}`) ?? ""),
              published: f.get(`pub-${l}`) === "on",
            },
          ]),
        );
        start(async () => {
          const r = await saveCategoryAction({
            id: c?.id ?? "",
            sortOrder: f.get("sortOrder"),
            appliesTo: f.getAll("appliesTo"),
            coverAssetId: String(f.get("coverAssetId") ?? ""),
            shown: f.get("shown") === "on",
            names,
          });
          setState(r);
          if (!c && r.status === "success") form.reset();
        });
      }}
    >
      <fieldset disabled={!canEdit} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-4">
          <fieldset>
            <legend className={labelText}>Used for</legend>
            <div className="mt-1 flex gap-4">
              {[
                ["EXCURSION", "Excursions"],
                ["TOUR", "Tours"],
              ].map(([v, label]) => (
                <label key={v} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="appliesTo"
                    value={v}
                    defaultChecked={c ? c.appliesTo.includes(v) : true}
                  />{" "}
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Order</span>
            <input
              type="number"
              name="sortOrder"
              min={0}
              max={10000}
              defaultValue={c?.sortOrder ?? 0}
              className={`${inputClass} w-24`}
            />
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="shown" defaultChecked={c ? c.shown : true} disabled={!canPublish} />
            Show in &ldquo;Find your kind of trip&rdquo; on the homepage
          </label>
          {c && (
            <span className={hintText}>
              Key {c.key} · {c.products} product(s)
            </span>
          )}
        </div>
        <div className="max-w-sm">
          <MediaPicker
            name="coverAssetId"
            label="Cover photo (homepage trip-category card)"
            value={c?.coverAssetId ?? ""}
            library={images}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {locales.map((l) => (
            <div key={l} className="flex flex-col gap-1">
              <label htmlFor={`${prefix}-name-${l}`} className={labelText}>
                {localeInfo[l].englishName}
              </label>
              <input
                id={`${prefix}-name-${l}`}
                name={`name-${l}`}
                defaultValue={c?.names[l]?.name ?? ""}
                maxLength={160}
                dir={localeInfo[l].dir}
                lang={l}
                className={inputClass}
              />
              <textarea
                name={`desc-${l}`}
                aria-label={`${localeInfo[l].englishName} short description`}
                placeholder="Short description (optional)"
                defaultValue={c?.names[l]?.description ?? ""}
                maxLength={600}
                rows={2}
                dir={localeInfo[l].dir}
                lang={l}
                className="rounded-lg border border-admin-line bg-white p-2 text-sm"
              />
              <label className="flex items-center gap-1.5 text-xs text-grey-500">
                <input
                  type="checkbox"
                  name={`pub-${l}`}
                  defaultChecked={c?.names[l]?.status === "PUBLISHED"}
                  disabled={!canPublish}
                />{" "}
                Shown on the website
              </label>
            </div>
          ))}
        </div>
      </fieldset>
      <Message state={state} />
      {canEdit && (
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : c ? "Save category" : "Add category"}
          </button>
          {c && canDelete && c.products === 0 && (
            <button
              type="button"
              disabled={pending}
              className={dangerButton}
              onClick={() => {
                if (window.confirm("Delete this category?"))
                  start(async () => setState(await deleteCategoryAction(c.id)));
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

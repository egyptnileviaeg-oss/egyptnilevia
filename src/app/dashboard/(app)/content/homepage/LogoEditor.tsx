"use client";

import { useState, useTransition } from "react";
import type { LogoConfig } from "@/server/modules/cms/brand";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../../action-state";
import { hintText, inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { MediaPicker } from "../MediaPicker";
import { saveLogosAction } from "./actions";

/**
 * Homepage Builder sections 13 and 14 (D-067): the header and footer logos. Upload or replace,
 * preview at the chosen height, and an optional separate logo for phones. Empty = brand artwork.
 */
export function LogoEditor({
  which,
  number,
  config,
  images,
  canEdit,
}: {
  which: "header" | "footer";
  number: number;
  config: LogoConfig;
  images: PickerMedia[];
  canEdit: boolean;
}) {
  const [slot, setSlot] = useState(config[which]);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const thumb = (id: string | null) => (id ? images.find((m) => m.id === id)?.thumbUrl : null);
  const preview = (id: string | null, h: number, label: string) => (
    <figure className="flex flex-col gap-2">
      <figcaption className={labelText}>{label}</figcaption>
      <div className={`flex min-h-24 items-center rounded-xl border border-admin-line p-4 ${which === "footer" ? "bg-[#071c2e]" : "bg-white"}`}>
        {thumb(id) ? (
          // eslint-disable-next-line @next/next/no-img-element -- dashboard preview of an uploaded file
          <img src={thumb(id)!} alt="" style={{ height: h, width: "auto" }} className="max-w-full" />
        ) : (
          <span className={which === "footer" ? "text-sm text-white/70" : hintText}>{id ? "New upload: the preview shows after saving." : "Brand logo (nothing uploaded)"}</span>
        )}
      </div>
    </figure>
  );
  const title = which === "header" ? "Header logo" : "Footer logo";
  return (
    <form
      className="flex flex-col gap-5 p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setState(await saveLogosAction({ ...config, [which]: slot })));
      }}
    >
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-admin-muted uppercase">Section {number}</p>
        <h2 className="text-xl font-semibold text-admin-900">{title}</h2>
        <p className={hintText}>
          {which === "header"
            ? "Shown at the top of every website page. Use a wide logo with a transparent background (PNG or WebP)."
            : "Shown in the dark footer of every website page. Use a light-coloured logo with a transparent background."}{" "}
          Remove the upload to go back to the brand logo.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <MediaPicker name={`${which}-desktop`} label="Logo (desktop and tablet)" value={slot.assetId ?? ""} library={images} disabled={!canEdit} onChange={(id) => setSlot({ ...slot, assetId: id || null })} />
          <label className="flex flex-col gap-1">
            <span className={labelText}>Height in pixels</span>
            <input type="number" min={16} max={160} value={slot.height} disabled={!canEdit} onChange={(e) => setSlot({ ...slot, height: Number(e.target.value) })} className={inputClass} />
          </label>
          {preview(slot.assetId, slot.height, "Preview (desktop)")}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <MediaPicker name={`${which}-mobile`} label="Phone logo (optional)" value={slot.mobileAssetId ?? ""} library={images} disabled={!canEdit} onChange={(id) => setSlot({ ...slot, mobileAssetId: id || null })} />
          <label className="flex flex-col gap-1">
            <span className={labelText}>Phone height in pixels</span>
            <input type="number" min={16} max={120} value={slot.mobileHeight} disabled={!canEdit} onChange={(e) => setSlot({ ...slot, mobileHeight: Number(e.target.value) })} className={inputClass} />
          </label>
          {preview(slot.mobileAssetId ?? slot.assetId, slot.mobileHeight, "Preview (phone)")}
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={primaryButton}>
            Save {title.toLowerCase()}
          </button>
          <Message state={state} />
        </div>
      )}
    </form>
  );
}

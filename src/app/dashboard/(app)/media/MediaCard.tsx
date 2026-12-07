"use client";

import { useState, useTransition } from "react";
import { localeInfo, locales } from "@/i18n/config";
import type { ActionState } from "../action-state";
import { dangerButton, inputClass, labelText, Message, primaryButton, smallButton } from "../form-bits";
import { saveMediaAltAction } from "../products/actions";
import {
  editImageAction,
  focalAction,
  purgeAction,
  restoreAction,
  saveMetaAction,
  trashAction,
} from "./actions";

export type MediaRow = {
  id: string;
  url: string;
  thumbUrl: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  filename: string;
  alt: Record<string, string>;
  uses: number;
  mimeType?: string;
  folderId?: string | null;
  tags?: string[];
  focalX?: number;
  focalY?: number;
};
type Folder = { id: string; name: string };
type Panel = null | "alt" | "organise" | "edit";
const ASPECTS = ["original", "16:9", "3:2", "4:3", "1:1", "4:5"];

export function MediaCard({
  m,
  canEdit,
  canDelete,
  folders = [],
  trash = false,
  video = false,
}: {
  m: MediaRow;
  canEdit: boolean;
  canDelete: boolean;
  folders?: Folder[];
  trash?: boolean;
  video?: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [focal, setFocal] = useState({ x: m.focalX ?? 0.5, y: m.focalY ?? 0.5 });
  const run = (fn: () => Promise<ActionState>) => start(async () => setState(await fn()));
  const toggle = (p: Panel) => setPanel(panel === p ? null : p);
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-admin-line bg-white p-2 shadow-card transition hover:shadow-lift">
      {video ? (
        <video
          src={m.url}
          controls
          preload="metadata"
          className="aspect-video w-full rounded-lg bg-admin-900"
          aria-label={m.filename}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={m.thumbUrl}
          alt={m.alt.en || m.filename}
          loading="lazy"
          className="aspect-[3/2] w-full rounded-lg object-cover"
          style={{ objectPosition: `${Math.round(focal.x * 100)}% ${Math.round(focal.y * 100)}%` }}
        />
      )}
      <div className="text-xs text-grey-500">
        <p className="truncate font-medium text-admin-900" title={m.filename}>
          {m.filename}
        </p>
        <p>
          {!video && (
            <>
              {m.width} × {m.height} ·{" "}
            </>
          )}
          {m.bytes
            ? `${m.bytes > 2_000_000 ? `${(m.bytes / 1_048_576).toFixed(1)} MB` : `${Math.round(m.bytes / 1024)} KB`}`
            : ""}{" "}
          · {m.uses ? `used ${m.uses}×` : "not used"}
        </p>
        {!video && !trash && !m.alt.en && <p className="text-warning-600">No English description</p>}
        {!!m.tags?.length && <p>Tags: {m.tags.join(", ")}</p>}
      </div>
      <div className="flex flex-wrap gap-1">
        {trash ? (
          canDelete && (
            <>
              <button
                type="button"
                className={smallButton}
                disabled={pending}
                onClick={() => run(() => restoreAction(m.id))}
              >
                Restore
              </button>
              <button
                type="button"
                className={dangerButton}
                disabled={pending}
                onClick={() =>
                  confirm(`Delete ${m.filename} for good? This cannot be undone.`) &&
                  run(() => purgeAction(m.id))
                }
              >
                Delete for good
              </button>
            </>
          )
        ) : (
          <>
            <a href={m.url} target="_blank" rel="noreferrer" className={smallButton}>
              Open
            </a>
            {canEdit && (
              <>
                <button
                  type="button"
                  className={smallButton}
                  aria-expanded={panel === "alt"}
                  onClick={() => toggle("alt")}
                >
                  {video ? "Title" : "Descriptions"}
                </button>
                <button
                  type="button"
                  className={smallButton}
                  aria-expanded={panel === "organise"}
                  onClick={() => toggle("organise")}
                >
                  Folder & tags
                </button>
                {!video && (
                  <button
                    type="button"
                    className={smallButton}
                    aria-expanded={panel === "edit"}
                    onClick={() => toggle("edit")}
                  >
                    Crop & focus
                  </button>
                )}
              </>
            )}
            {canDelete && m.uses === 0 && (
              <button
                type="button"
                className={dangerButton}
                disabled={pending}
                onClick={() => run(() => trashAction(m.id))}
              >
                Move to Trash
              </button>
            )}
          </>
        )}
      </div>
      {panel === "alt" && (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(() =>
              saveMediaAltAction(m.id, Object.fromEntries(locales.map((l) => [l, String(f.get(l) ?? "")]))),
            );
          }}
        >
          <p className="text-xs text-grey-500">
            {video
              ? "A short title for screen readers."
              : "Describe what the photo shows, for screen readers and search engines."}
          </p>
          {locales.map((l) => (
            <label key={l} className="flex flex-col text-xs">
              <span className="font-medium">{localeInfo[l].englishName}</span>
              <input
                name={l}
                defaultValue={m.alt[l]}
                maxLength={300}
                dir={localeInfo[l].dir}
                lang={l}
                className="h-8 rounded-md border border-grey-300 px-2 text-sm"
              />
            </label>
          ))}
          <button type="submit" disabled={pending} className={smallButton}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      )}
      {panel === "organise" && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveMetaAction(m.id, Object.fromEntries(new FormData(e.currentTarget))));
          }}
        >
          <label className="flex flex-col gap-1 text-xs">
            <span className={labelText}>Folder</span>
            <select name="folderId" defaultValue={m.folderId ?? ""} className={inputClass}>
              <option value="">No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className={labelText}>Tags (comma-separated)</span>
            <input name="tags" defaultValue={m.tags?.join(", ")} maxLength={400} className={inputClass} />
          </label>
          <button type="submit" disabled={pending} className={smallButton}>
            Save
          </button>
        </form>
      )}
      {panel === "edit" && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            run(() =>
              editImageAction(m.id, {
                rotate: d.get("rotate"),
                aspect: d.get("aspect"),
                focalX: focal.x,
                focalY: focal.y,
              }),
            );
          }}
        >
          <p className="text-xs text-grey-500">
            Click the photo to set the focal point: the part that always stays in view.
          </p>
          <button
            type="button"
            className="relative block cursor-crosshair"
            aria-label="Set the focal point"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setFocal({
                x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
                y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
              });
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.thumbUrl} alt="" className="w-full rounded-lg" />
            <span
              aria-hidden
              className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gold-500 shadow"
              style={{ left: `${focal.x * 100}%`, top: `${focal.y * 100}%` }}
            />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs">
              <span className={labelText}>Rotate</span>
              <select name="rotate" defaultValue="0" className={inputClass}>
                <option value="0">No</option>
                <option value="90">90° right</option>
                <option value="180">180°</option>
                <option value="270">90° left</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className={labelText}>Shape</span>
              <select name="aspect" defaultValue="original" className={inputClass}>
                {ASPECTS.map((a) => (
                  <option key={a} value={a}>
                    {a === "original" ? "Original" : a}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={smallButton}
              disabled={pending}
              onClick={() => run(() => focalAction(m.id, { focalX: focal.x, focalY: focal.y }))}
            >
              Save focal point only
            </button>
            <button type="submit" className={primaryButton} disabled={pending}>
              {pending ? "Working…" : "Apply crop"}
            </button>
          </div>
          <p className="text-xs text-grey-500">
            Cropping always starts from the photo as uploaded, so “Original” with no rotation undoes it.
          </p>
        </form>
      )}
      <Message state={state} />
    </li>
  );
}

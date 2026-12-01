"use client";

import { useState, useTransition } from "react";
import { localeInfo, locales } from "@/i18n/config";
import type { ActionState } from "../action-state";
import { dangerButton, Message, smallButton } from "../form-bits";
import { deleteMediaAction, saveMediaAltAction } from "../products/actions";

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
};

export function MediaCard({ m, canEdit, canDelete }: { m: MediaRow; canEdit: boolean; canDelete: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <li className="flex flex-col gap-2 rounded-[6px] border border-grey-200 bg-white p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={m.thumbUrl}
        alt={m.alt.en || m.filename}
        loading="lazy"
        className="aspect-[3/2] w-full rounded-[2px] object-cover"
      />
      <div className="text-xs text-grey-500">
        <p className="truncate font-medium text-navy-900" title={m.filename}>
          {m.filename}
        </p>
        <p>
          {m.width} × {m.height} · {m.bytes ? `${Math.round(m.bytes / 1024)} KB` : ""} ·{" "}
          {m.uses ? `used ${m.uses}×` : "not used"}
        </p>
        {!m.alt.en && <p className="text-warning-600">No English description</p>}
      </div>
      <div className="flex flex-wrap gap-1">
        <a href={m.url} target="_blank" rel="noreferrer" className={smallButton}>
          Open
        </a>
        {canEdit && (
          <button type="button" className={smallButton} aria-expanded={open} onClick={() => setOpen(!open)}>
            Descriptions
          </button>
        )}
        {canDelete && m.uses === 0 && (
          <button
            type="button"
            className={dangerButton}
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Delete ${m.filename}? This cannot be undone.`)) return;
              start(async () => setState(await deleteMediaAction(m.id)));
            }}
          >
            Delete
          </button>
        )}
      </div>
      {open && (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const alt = Object.fromEntries(locales.map((l) => [l, String(f.get(l) ?? "")]));
            start(async () => setState(await saveMediaAltAction(m.id, alt)));
          }}
        >
          <p className="text-xs text-grey-500">
            Describe what the photo shows, for screen readers and search engines.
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
                className="h-8 rounded-[4px] border border-grey-300 px-2 text-sm"
              />
            </label>
          ))}
          <button type="submit" disabled={pending} className={smallButton}>
            {pending ? "Saving…" : "Save descriptions"}
          </button>
        </form>
      )}
      <Message state={state} />
    </li>
  );
}

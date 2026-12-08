"use client";

import { useState, useTransition } from "react";
import type { PageHeroesEdit } from "@/server/modules/cms/page-heroes";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../../action-state";
import { hintText, Message, primaryButton } from "../../form-bits";
import { MediaPicker } from "../MediaPicker";
import { savePageHeroesAction } from "./actions";

/**
 * Homepage Builder: the top-banner photo of every landing page and destination, each with its own
 * preview. Empty slots use the page's default (a destination falls back to its card photo).
 */
export function PageHeroEditor({
  number,
  slots,
  config,
  images,
  canEdit,
}: {
  number: number;
  slots: readonly { key: string; label: string; path: string }[];
  config: PageHeroesEdit;
  images: PickerMedia[];
  canEdit: boolean;
}) {
  const [pages, setPages] = useState(config.pages);
  const [dests, setDests] = useState(() => Object.fromEntries(config.destinations.map((d) => [d.id, d.bannerAssetId])));
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-6 p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setState(await savePageHeroesAction({ pages, destinations: dests })));
      }}
    >
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-admin-muted uppercase">Section {number}</p>
        <h2 className="text-xl font-semibold text-admin-900">Page banner photos</h2>
        <p className={hintText}>
          The wide photo at the top of each page. Use a landscape photo of at least 1920 pixels wide. Leave a page empty to keep
          its default look; a destination without a banner shows its main card photo.
        </p>
      </div>
      <fieldset className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-admin-900">Pages</legend>
        {slots.map((s) => (
          <div key={s.key} className="min-w-0">
            <MediaPicker
              name={`hero-${s.key}`}
              label={`${s.label} (${s.path})`}
              value={pages[s.key] ?? ""}
              library={images}
              disabled={!canEdit}
              onChange={(id) => setPages((p) => ({ ...p, [s.key]: id || null }))}
            />
          </div>
        ))}
      </fieldset>
      <fieldset className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-admin-900">Destinations</legend>
        {config.destinations.map((d) => (
          <div key={d.id} className="min-w-0">
            <MediaPicker
              name={`hero-dest-${d.id}`}
              label={d.name}
              value={dests[d.id] ?? ""}
              library={images}
              disabled={!canEdit}
              onChange={(id) => setDests((p) => ({ ...p, [d.id]: id || null }))}
            />
          </div>
        ))}
      </fieldset>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={primaryButton}>
            Save banner photos
          </button>
          <Message state={state} />
        </div>
      )}
    </form>
  );
}

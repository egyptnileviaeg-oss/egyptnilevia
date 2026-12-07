"use client";

import { useActionState, useState, useTransition } from "react";
import type { DestinationForEdit } from "@/server/modules/catalog-admin/destinations";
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
import { archiveDestinationAction, saveDestinationAction, type DestinationSection } from "../actions";

function useSave(id: string, section: DestinationSection, locale?: string) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return {
    state,
    pending,
    save: (payload: unknown) =>
      start(async () => setState(await saveDestinationAction(id, section, payload, locale))),
  };
}

export function DestinationTexts({
  d,
  locale,
  languageName,
  canEdit,
  canPublish,
}: {
  d: DestinationForEdit;
  locale: string;
  languageName: string;
  canEdit: boolean;
  canPublish: boolean;
}) {
  const s = useSave(d.id, "text", locale);
  const t = d.translations[locale];
  const status = t?.status ?? "DRAFT";
  const editable = canEdit && (status !== "PUBLISHED" || canPublish);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const f = (name: keyof NonNullable<typeof t>, label: string, max: number, rows?: number, hint?: string) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      {rows ? (
        <textarea
          name={name}
          rows={rows}
          maxLength={max}
          defaultValue={t?.[name] ?? ""}
          dir={dir}
          lang={locale}
          className={areaClass}
        />
      ) : (
        <input
          name={name}
          maxLength={max}
          defaultValue={t?.[name] ?? ""}
          dir={dir}
          lang={locale}
          className={inputClass}
        />
      )}
      {hint && <span className={hintText}>{hint}</span>}
    </label>
  );
  return (
    <form
      key={locale}
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        s.save({ ...data, status: submitter?.value ?? status });
      }}
    >
      <p className={hintText}>
        {languageName} texts are <strong>{status === "PUBLISHED" ? "published" : "a draft"}</strong>.
      </p>
      <fieldset disabled={!editable} className="flex flex-col gap-4">
        {f("name", "Name", 160)}
        {f("slug", "Web address", 160, undefined, "Leave empty to build it from the name.")}
        {f("intro", "Introduction", 1000, 3)}
        {f(
          "body",
          "About this destination",
          20000,
          10,
          "Paragraphs separated by an empty line; ## for a heading, - for a bullet.",
        )}
        {f("bestTimeToVisit", "Best time to visit", 2000, 3)}
        {f("seoTitle", "Search engine title (optional)", 160)}
        {f("seoDescription", "Search engine description (optional)", 320, 2)}
      </fieldset>
      <Message state={s.state} />
      {canEdit && !editable && (
        <p className={hintText}>These texts are live. Changing them needs the right to publish.</p>
      )}
      {editable && (
        <div className="flex flex-wrap gap-2">
          <button type="submit" value={status} disabled={s.pending} className={primaryButton}>
            {s.pending ? "Saving…" : status === "PUBLISHED" ? "Save" : "Save as draft"}
          </button>
          {canPublish && status !== "PUBLISHED" && (
            <button type="submit" value="PUBLISHED" disabled={s.pending} className={primaryButton}>
              Save and publish {languageName}
            </button>
          )}
          {canPublish && status === "PUBLISHED" && (
            <button type="submit" value="DRAFT" disabled={s.pending} className={secondaryButton}>
              Save and hide {languageName}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

export function DestinationSettings({
  d,
  library,
  canEdit,
}: {
  d: DestinationForEdit;
  library: { id: string; thumbUrl: string; filename: string }[];
  canEdit: boolean;
}) {
  const s = useSave(d.id, "settings");
  const [hero, setHero] = useState(d.hero?.id ?? "");
  const current =
    library.find((m) => m.id === hero)?.thumbUrl ?? (hero === d.hero?.id ? d.hero?.url : undefined);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        s.save({ ...Object.fromEntries(new FormData(e.currentTarget)), heroAssetId: hero });
      }}
    >
      <fieldset disabled={!canEdit} className="grid gap-4 md:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Latitude</span>
          <input name="latitude" inputMode="decimal" defaultValue={d.latitude} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Longitude</span>
          <input name="longitude" inputMode="decimal" defaultValue={d.longitude} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Order in lists</span>
          <input
            type="number"
            name="sortOrder"
            min={0}
            max={10000}
            defaultValue={d.sortOrder}
            className={inputClass}
          />
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-3">
          <input type="checkbox" name="isFeatured" defaultChecked={d.isFeatured} /> Featured destination (shown first on the homepage &ldquo;Where to go&rdquo; grid)
        </label>
      </fieldset>
      <div className="flex flex-col gap-2">
        <span className={labelText}>Main photo</span>
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current} alt="Chosen main photo" className="h-32 w-48 rounded-md object-cover" />
        ) : (
          <p className={hintText}>No main photo yet.</p>
        )}
        {canEdit && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {library.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={hero === m.id}
                  onClick={() => setHero(hero === m.id ? "" : m.id)}
                  className="block w-full rounded-md border-2 border-transparent aria-pressed:border-admin-900"
                  aria-label={`Use ${m.filename} as main photo`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.thumbUrl} alt="" className="aspect-[3/2] w-full rounded-[2px] object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {canEdit && library.length === 0 && (
          <p className={hintText}>Upload photos in the Media library first.</p>
        )}
      </div>
      <Message state={s.state} />
      {canEdit && (
        <button type="submit" disabled={s.pending} className={`${primaryButton} self-start`}>
          {s.pending ? "Saving…" : "Save settings"}
        </button>
      )}
    </form>
  );
}

export function DestinationStatus({
  d,
  canPublish,
  canArchive,
}: {
  d: DestinationForEdit;
  canPublish: boolean;
  canArchive: boolean;
}) {
  const s = useSave(d.id, d.status === "PUBLISHED" ? "unpublish" : "publish");
  const [state, archive, archiving] = useActionState<ActionState, FormData>(archiveDestinationAction, {
    status: "idle",
  });
  const [confirm, setConfirm] = useState(false);
  return (
    <aside
      aria-label="Publishing"
      className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
    >
      <p className={hintText}>
        {d.products} product{d.products === 1 ? "" : "s"} use this as the main destination.
      </p>
      <Message state={s.state} />
      <div className="flex flex-wrap gap-2">
        {canPublish && (
          <button
            type="button"
            disabled={s.pending}
            className={d.status === "PUBLISHED" ? secondaryButton : primaryButton}
            onClick={() => s.save(null)}
          >
            {d.status === "PUBLISHED" ? "Unpublish" : "Publish"}
          </button>
        )}
        {canArchive && !confirm && (
          <button type="button" className={dangerButton} onClick={() => setConfirm(true)}>
            Archive…
          </button>
        )}
      </div>
      {confirm && (
        <form action={archive} className="flex flex-col gap-2 rounded-md bg-danger-50 p-3">
          <input type="hidden" name="id" value={d.id} />
          <p className="text-sm">
            Archiving removes the destination from the website. It is refused while products use it as their
            main destination.
          </p>
          <Message state={state} />
          <div className="flex gap-2">
            <button type="submit" disabled={archiving} className={dangerButton}>
              Archive this destination
            </button>
            <button type="button" className={smallButton} onClick={() => setConfirm(false)}>
              Keep it
            </button>
          </div>
        </form>
      )}
    </aside>
  );
}

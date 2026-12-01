"use client";

import { useState } from "react";
import type { ProductForEdit } from "@/server/modules/catalog-admin/products";
import { hintText, labelText, Message, primaryButton, smallButton } from "../../form-bits";
import { Uploader } from "../../media/Uploader";
import { useSection } from "./use-section";

type LibraryImage = { id: string; thumbUrl: string; filename: string; alt: string };

export function PhotosSection({
  p,
  library,
  canEdit,
  canUpload,
  maxMb,
}: {
  p: ProductForEdit;
  library: LibraryImage[];
  canEdit: boolean;
  canUpload: boolean;
  maxMb: number;
}) {
  const s = useSection(p.id, "photos");
  const known = new Map<string, { id: string; url: string; name: string }>();
  for (const img of library) known.set(img.id, { id: img.id, url: img.thumbUrl, name: img.filename });
  if (p.cover) known.set(p.cover.id, known.get(p.cover.id) ?? p.cover);
  for (const g of p.gallery) known.set(g.id, known.get(g.id) ?? g);
  const [cover, setCover] = useState<string | null>(p.cover?.id ?? null);
  const [gallery, setGallery] = useState<string[]>(p.gallery.map((g) => g.id));
  const toggle = (id: string) => setGallery((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  const move = (i: number, d: number) =>
    setGallery((g) => {
      const n = [...g];
      const [x] = n.splice(i, 1);
      n.splice(i + d, 0, x);
      return n;
    });
  const coverImg = cover ? known.get(cover) : null;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="chosen" className="flex flex-col gap-3">
        <h2 id="chosen" className="text-lg font-semibold text-navy-900">
          Chosen photos
        </h2>
        <div className="flex flex-wrap gap-6">
          <div className="flex flex-col gap-1">
            <span className={labelText}>Cover</span>
            {coverImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverImg.url} alt={coverImg.name} className="h-32 w-48 rounded-[4px] object-cover" />
            ) : (
              <p
                className={`${hintText} flex h-32 w-48 items-center justify-center rounded-[4px] border border-dashed border-grey-300 p-2 text-center`}
              >
                No cover yet
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <span className={labelText}>Gallery, in order ({gallery.length})</span>
            <ol className="flex flex-wrap gap-3">
              {gallery.map((id, i) => {
                const img = known.get(id);
                return (
                  <li key={id} className="flex flex-col gap-1">
                    {img && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img.url} alt={img.name} className="h-24 w-32 rounded-[4px] object-cover" />
                    )}
                    {canEdit && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className={smallButton}
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                          aria-label={`Move photo ${i + 1} earlier`}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className={smallButton}
                          disabled={i === gallery.length - 1}
                          onClick={() => move(i, 1)}
                          aria-label={`Move photo ${i + 1} later`}
                        >
                          →
                        </button>
                        <button
                          type="button"
                          className={smallButton}
                          onClick={() => toggle(id)}
                          aria-label={`Remove photo ${i + 1} from the gallery`}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {gallery.length === 0 && <p className={hintText}>No gallery photos yet.</p>}
          </div>
        </div>
        <Message state={s.state} />
        {canEdit && (
          <button
            type="button"
            className={`${primaryButton} self-start`}
            disabled={s.pending}
            onClick={() => s.save({ coverId: cover, galleryIds: gallery })}
          >
            {s.pending ? "Saving…" : "Save photos"}
          </button>
        )}
      </section>
      {canEdit && (
        <section aria-labelledby="library" className="flex flex-col gap-3">
          <h2 id="library" className="text-lg font-semibold text-navy-900">
            Media library
          </h2>
          {canUpload && <Uploader maxMb={maxMb} />}
          <p className={hintText}>
            The newest {library.length} photos. Choose a cover and the gallery photos, then save.
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {library.map((img) => (
              <li
                key={img.id}
                className="flex flex-col gap-1 rounded-[4px] border border-grey-200 bg-white p-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.thumbUrl}
                  alt={img.alt || img.filename}
                  className="aspect-[3/2] w-full rounded-[2px] object-cover"
                />
                <span className="truncate text-xs text-grey-500" title={img.filename}>
                  {img.filename}
                </span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    className={smallButton}
                    aria-pressed={cover === img.id}
                    onClick={() => setCover(cover === img.id ? null : img.id)}
                    aria-label={`Use ${img.filename} as cover`}
                  >
                    {cover === img.id ? "Cover ✓" : "Cover"}
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    aria-pressed={gallery.includes(img.id)}
                    onClick={() => toggle(img.id)}
                    aria-label={`Show ${img.filename} in the gallery`}
                  >
                    {gallery.includes(img.id) ? "Gallery ✓" : "Gallery"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {library.length === 0 && <p className={hintText}>The library is empty. Upload photos above.</p>}
        </section>
      )}
    </div>
  );
}

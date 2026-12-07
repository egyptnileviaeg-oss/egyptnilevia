"use client";

import { ArrowLeft, ArrowRight, Film, ImagePlus, RefreshCw, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { ProductForEdit } from "@/server/modules/catalog-admin/products";
import { hintText, Message, secondaryButton, smallButton } from "../../form-bits";
import { useSection } from "./use-section";
import { checkFile, uploadFile } from "../../content/MediaPicker";

type LibraryImage = { id: string; thumbUrl: string; filename: string; alt: string };
type Img = { id: string; url: string; name: string };

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif";

/** Sends one photo to the upload route, which checks it again and returns its library id. */
async function uploadOne(file: File): Promise<Img> {
  const body = new FormData();
  body.set("file", file);
  const res = await fetch("/api/media/upload", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: string };
  if (!res.ok || !json.id)
    throw new Error(
      `${file.name}: ${json.error ?? (res.status === 413 ? "the file is larger than the server accepts" : `upload failed (server answered ${res.status})`)}`,
    );
  return { id: json.id, url: json.url ?? URL.createObjectURL(file), name: file.name };
}

/**
 * Photos tab: the cover and the gallery are uploaded from the computer right here, and every change
 * (upload, replace, delete, reorder) is saved straight away. The media library stays as an extra source.
 */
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
  const [known, setKnown] = useState(() => {
    const m = new Map<string, Img>();
    for (const img of library) m.set(img.id, { id: img.id, url: img.thumbUrl, name: img.filename });
    if (p.cover) m.set(p.cover.id, m.get(p.cover.id) ?? p.cover);
    for (const g of p.gallery) m.set(g.id, m.get(g.id) ?? g);
    return m;
  });
  const [cover, setCover] = useState<string | null>(p.cover?.id ?? null);
  const [gallery, setGallery] = useState<string[]>(p.gallery.map((g) => g.id));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replaceAt, setReplaceAt] = useState<number | null>(null);

  const [videos, setVideos] = useState(p.videos);
  const videoInput = useRef<HTMLInputElement>(null);
  const commit = (c: string | null, list: string[], vids = videos) => {
    const g = list.filter((x) => x !== c);
    setCover(c);
    setGallery(g);
    setVideos(vids);
    s.save({ coverId: c, galleryIds: g, videoIds: vids.map((v) => v.id) });
  };
  const onVideos = async (files: File[]) => {
    setError(null);
    const added: Img[] = [];
    const bad: string[] = [];
    for (const [i, f] of files.entries()) {
      const problem = checkFile(f, "video");
      if (problem) {
        bad.push(`${f.name}: ${problem}`);
        continue;
      }
      try {
        const r = await uploadFile(f, "video", (pct) => setBusy(`Uploading video ${files.length > 1 ? `${i + 1} of ${files.length}` : ""}: ${f.name} (${pct}%)`));
        added.push({ id: r.id, url: r.url, name: f.name });
      } catch (e) {
        bad.push(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy(null);
    if (bad.length) setError(bad.join(" · "));
    const next = [...videos, ...added.filter((a) => !videos.some((v) => v.id === a.id))].slice(0, 10);
    if (added.length) commit(cover, gallery, next);
  };
  const learn = (imgs: Img[]) =>
    setKnown((m) => {
      const n = new Map(m);
      for (const i of imgs) n.set(i.id, i);
      return n;
    });
  const tooBig = (f: File) => f.size > maxMb * 1024 * 1024;

  const send = async (files: File[], label: string) => {
    setError(null);
    const ok: Img[] = [];
    const bad: string[] = [];
    for (const [i, f] of files.entries()) {
      setBusy(`${label} ${files.length > 1 ? `${i + 1} of ${files.length}` : ""}: ${f.name}`);
      if (tooBig(f)) {
        bad.push(`${f.name}: larger than ${maxMb} MB`);
        continue;
      }
      try {
        ok.push(await uploadOne(f));
      } catch (e) {
        bad.push(e instanceof Error ? e.message : `${f.name}: upload failed`);
      }
    }
    setBusy(null);
    if (bad.length) setError(bad.join(" · "));
    learn(ok);
    return ok;
  };

  const onCover = async (files: File[]) => {
    const [img] = await send(files.slice(0, 1), "Uploading cover");
    if (img)
      commit(
        img.id,
        gallery.filter((x) => x !== img.id),
      );
  };
  const onGallery = async (files: File[]) => {
    const imgs = await send(files, "Uploading");
    const add = imgs.map((i) => i.id).filter((id) => !gallery.includes(id));
    if (add.length) commit(cover, [...gallery, ...add].slice(0, 40));
  };
  const onReplace = async (files: File[]) => {
    const at = replaceAt;
    setReplaceAt(null);
    if (at === null) return;
    const [img] = await send(files.slice(0, 1), "Replacing");
    if (!img) return;
    const g = [...gallery];
    g[at] = img.id;
    commit(cover, [...new Set(g)]);
  };
  const move = (i: number, d: number) => {
    const g = [...gallery];
    const [x] = g.splice(i, 1);
    g.splice(i + d, 0, x);
    commit(cover, g);
  };
  const onPick = (fn: (f: File[]) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length) fn(files);
  };

  const coverImg = cover ? known.get(cover) : null;
  const working = Boolean(busy) || s.pending;
  const upload = canEdit && canUpload;

  return (
    <div className="flex flex-col gap-6">
      {upload && (
        <>
          <input
            ref={coverInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={onPick(onCover)}
            aria-label="Choose a cover photo"
          />
          <input
            ref={galleryInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={onPick(onGallery)}
            multiple
            aria-label="Choose gallery photos"
          />
          <input
            ref={replaceInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={onPick(onReplace)}
            aria-label="Choose a replacement photo"
          />
          <input
            ref={videoInput}
            type="file"
            accept="video/mp4,video/webm"
            hidden
            onChange={onPick(onVideos)}
            multiple
            aria-label="Choose videos"
          />
        </>
      )}
      <div aria-live="polite" className="text-sm">
        {busy && <p className="text-grey-500">{busy}</p>}
        {!busy && s.pending && <p className="text-grey-500">Saving…</p>}
        {error && <p className="text-danger-600">{error}</p>}
        {!busy && !s.pending && <Message state={s.state} />}
      </div>

      <section
        aria-labelledby="cover-h"
        className="flex flex-col gap-3 rounded-2xl border border-admin-line bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="cover-h" className="text-lg font-semibold text-admin-900">
              Cover photo
            </h2>
            <p className={hintText}>Shown on cards and at the top of the page. Wide photos work best.</p>
          </div>
          {upload && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={secondaryButton}
                disabled={working}
                onClick={() => coverInput.current?.click()}
              >
                {coverImg ? (
                  <RefreshCw aria-hidden className="size-4" />
                ) : (
                  <Upload aria-hidden className="size-4" />
                )}
                {coverImg ? "Replace cover" : "Upload cover"}
              </button>
              {coverImg && (
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={working}
                  onClick={() => commit(null, gallery)}
                >
                  <Trash2 aria-hidden className="size-4" />
                  Remove cover
                </button>
              )}
            </div>
          )}
        </div>
        {coverImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverImg.url}
            alt={coverImg.name}
            className="aspect-[16/9] w-full max-w-xl rounded-xl object-cover"
          />
        ) : (
          <button
            type="button"
            disabled={!upload || working}
            onClick={() => coverInput.current?.click()}
            className={`${hintText} flex aspect-[16/9] w-full max-w-xl flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-admin-line bg-admin-bg text-center enabled:hover:border-teal-500`}
          >
            <ImagePlus aria-hidden className="text-grey-400 size-8" />
            {upload ? "No cover yet. Click to upload one from your computer." : "No cover yet."}
          </button>
        )}
      </section>

      <section
        aria-labelledby="gallery-h"
        className="flex flex-col gap-3 rounded-2xl border border-admin-line bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="gallery-h" className="text-lg font-semibold text-admin-900">
              Gallery ({gallery.length})
            </h2>
            <p className={hintText}>
              JPEG, PNG, WebP, AVIF or HEIC, up to {maxMb} MB each. Shown in this order. Changes save straight
              away.
            </p>
          </div>
          {upload && (
            <button
              type="button"
              className={secondaryButton}
              disabled={working || gallery.length >= 40}
              onClick={() => galleryInput.current?.click()}
            >
              <Upload aria-hidden className="size-4" />
              Add photos
            </button>
          )}
        </div>
        {gallery.length === 0 && <p className={hintText}>No gallery photos yet.</p>}
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {gallery.map((id, i) => {
            const img = known.get(id);
            return (
              <li
                key={id}
                className="flex flex-col gap-2 rounded-xl border border-admin-line bg-admin-bg p-2"
              >
                <div className="relative">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.url}
                      alt={img.name}
                      className="aspect-[3/2] w-full rounded-lg object-cover"
                    />
                  )}
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-admin-900/80 px-2 py-0.5 text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      className={smallButton}
                      disabled={working || i === 0}
                      onClick={() => move(i, -1)}
                      aria-label={`Move photo ${i + 1} earlier`}
                      title="Move earlier"
                    >
                      <ArrowLeft aria-hidden className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className={smallButton}
                      disabled={working || i === gallery.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label={`Move photo ${i + 1} later`}
                      title="Move later"
                    >
                      <ArrowRight aria-hidden className="size-3.5" />
                    </button>
                    {upload && (
                      <button
                        type="button"
                        className={smallButton}
                        disabled={working}
                        onClick={() => {
                          setReplaceAt(i);
                          replaceInput.current?.click();
                        }}
                        aria-label={`Replace photo ${i + 1}`}
                        title="Replace"
                      >
                        <RefreshCw aria-hidden className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      className={smallButton}
                      disabled={working}
                      onClick={() =>
                        commit(
                          cover,
                          gallery.filter((x) => x !== id),
                        )
                      }
                      aria-label={`Delete photo ${i + 1} from the gallery`}
                      title="Delete"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section
        aria-labelledby="videos-h"
        className="flex flex-col gap-3 rounded-2xl border border-admin-line bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="videos-h" className="text-lg font-semibold text-admin-900">
              Videos ({videos.length})
            </h2>
            <p className={hintText}>MP4 or WebM, up to 100 MB each. Shown in their own section on the tour page.</p>
          </div>
          {upload && (
            <button
              type="button"
              className={secondaryButton}
              disabled={working || videos.length >= 10}
              onClick={() => videoInput.current?.click()}
            >
              <Film aria-hidden className="size-4" />
              Upload videos
            </button>
          )}
        </div>
        {videos.length === 0 ? (
          <p className={hintText}>No videos yet.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <li key={v.id} className="flex flex-col gap-2 rounded-xl border border-admin-line bg-admin-bg p-2">
                <video src={v.url} controls preload="metadata" className="aspect-video w-full rounded-lg bg-admin-900" />
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-admin-muted">{v.name}</span>
                  {canEdit && (
                    <button
                      type="button"
                      className={smallButton}
                      disabled={working}
                      onClick={() => commit(cover, gallery, videos.filter((x) => x.id !== v.id))}
                      aria-label={`Delete video ${v.name}`}
                      title="Delete"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}

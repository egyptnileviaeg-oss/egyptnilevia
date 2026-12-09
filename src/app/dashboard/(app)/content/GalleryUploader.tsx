"use client";

import { ArrowLeft, ArrowRight, Loader2, Trash2, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { hintText, labelText, smallButton } from "../form-bits";
import { checkFile, uploadFile } from "./MediaPicker";

export type GalleryPhoto = { id: string; url: string; name?: string };

/**
 * Several photos uploaded straight from the computer (drag and drop or choose), with reorder and remove.
 * Each id goes into the form as `name` (read it with FormData.getAll).
 */
export function GalleryUploader({ name, label, hint, value, max = 30, disabled, kind = "image" }: { name: string; label: string; hint?: string; value: GalleryPhoto[]; max?: number; disabled?: boolean; kind?: "image" | "video" }) {
  const [items, setItems] = useState(value);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const send = async (files: File[]) => {
    if (!files.length || busy) return;
    setError(null);
    const added: GalleryPhoto[] = [];
    const bad: string[] = [];
    for (const [i, f] of files.slice(0, max - items.length).entries()) {
      const problem = checkFile(f, kind);
      if (problem) {
        bad.push(`${f.name}: ${problem}`);
        continue;
      }
      try {
        const r = await uploadFile(f, kind, (pct) => setBusy(`Uploading ${i + 1} of ${files.length}: ${f.name} (${pct}%)`));
        added.push({ id: r.id, url: r.url, name: f.name });
      } catch (e) {
        bad.push(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy(null);
    if (bad.length) setError(bad.join(" · "));
    setItems((cur) => [...cur, ...added.filter((a) => !cur.some((c) => c.id === a.id))]);
    if (input.current) input.current.value = "";
  };
  const move = (i: number, d: number) =>
    setItems((cur) => {
      const n = [...cur];
      const [x] = n.splice(i, 1);
      n.splice(i + d, 0, x!);
      return n;
    });

  return (
    <div className="flex flex-col gap-2">
      <span className={labelText}>
        {label} ({items.length}/{max})
      </span>
      {hint && <span className={hintText}>{hint}</span>}
      {items.map((x) => (
        <input key={x.id} type="hidden" name={name} value={x.id} />
      ))}
      <input ref={input} type="file" hidden multiple accept={kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp"} onChange={(e) => send(Array.from(e.target.files ?? []))} />
      {items.length > 0 && (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((x, i) => (
            <li key={x.id} className="flex flex-col gap-1.5 rounded-xl border border-admin-line bg-admin-bg p-2">
              <div className="relative">
                {kind === "video" ? (
                  <video src={`${x.url}#t=0.1`} muted playsInline preload="metadata" className="aspect-[3/2] w-full rounded-lg bg-black object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={x.url} alt={x.name ?? ""} className="aspect-[3/2] w-full rounded-lg object-cover" />
                )}
                <span className="absolute top-1.5 left-1.5 rounded-full bg-admin-900/80 px-2 py-0.5 text-xs font-semibold text-white">{i + 1}</span>
              </div>
              {!disabled && (
                <div className="flex gap-1">
                  <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} earlier`}>
                    <ArrowLeft aria-hidden className="size-3.5" />
                  </button>
                  <button type="button" className={smallButton} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move photo ${i + 1} later`}>
                    <ArrowRight aria-hidden className="size-3.5" />
                  </button>
                  <button type="button" className={smallButton} onClick={() => setItems(items.filter((y) => y.id !== x.id))} aria-label={`Remove photo ${i + 1}`}>
                    <Trash2 aria-hidden className="size-3.5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {!disabled && items.length < max && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            send(Array.from(e.dataTransfer.files ?? []));
          }}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${over ? "border-admin-teal bg-admin-soft" : "border-admin-line bg-white hover:border-admin-teal hover:bg-admin-soft/60"}`}
        >
          {busy ? <Loader2 aria-hidden className="size-6 animate-spin text-admin-teal" /> : <UploadCloud aria-hidden className="size-6 text-admin-teal" />}
          <span className="text-sm font-medium text-admin-900">{busy ?? (kind === "video" ? "Drop videos here or choose from computer" : "Drop photos here or choose from computer")}</span>
          <span className="text-xs text-grey-500">{kind === "video" ? "MP4 or WebM. You can pick several at once." : "JPG, PNG or WebP, up to 15 MB each. You can pick several at once."}</span>
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { Film, ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import type { PickerMedia } from "@/server/modules/media/library";
import { makeVideoCovers } from "@/components/dashboard/VideoCovers";
import { hintText, labelText } from "../form-bits";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
const MAX_MB = { image: 15, video: 100 } as const;

type Uploaded = { id: string; url: string };

/** Sends one file to `/api/media/upload` with progress. Shared by every dashboard upload field. */
export function uploadFile(file: File, kind: "image" | "video", onProgress?: (pct: number) => void): Promise<Uploaded> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/media/upload${kind === "video" ? "?kind=video" : ""}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data: { id?: string; url?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.id && data.url) {
        if (kind === "video") void makeVideoCovers();
        resolve({ id: data.id, url: data.url });
      } else reject(new Error(data.error || `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Upload failed: the connection was interrupted."));
    xhr.send(body);
  });
}

/** Client-side check before sending; the server checks type and size again. */
export function checkFile(file: File, kind: "image" | "video"): string | null {
  const types = kind === "image" ? IMAGE_TYPES : VIDEO_TYPES;
  if (!types.includes(file.type)) return kind === "image" ? "Use a JPG, PNG or WebP photo." : "Use an MP4 or WebM video.";
  if (file.size > MAX_MB[kind] * 1024 * 1024) return `The file is larger than ${MAX_MB[kind]} MB.`;
  return null;
}

/**
 * One photo or video field, uploaded straight from the computer (drag and drop or Choose from computer).
 * `name` carries the stored file's id in the form. `library` is only used to show the current file.
 */
export function MediaPicker({
  name,
  label,
  value,
  library = [],
  kind = "image",
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  library?: Pick<PickerMedia, "id" | "thumbUrl" | "filename">[];
  kind?: "image" | "video";
  disabled?: boolean;
  onChange?: (id: string) => void;
}) {
  const [chosen, setChosen] = useState(value);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const known = library.find((m) => m.id === chosen);
  const url = preview ?? known?.thumbUrl ?? null;
  const busy = progress !== null;

  const set = (id: string, src: string | null) => {
    setChosen(id);
    setPreview(src);
    onChange?.(id);
  };
  const send = async (file: File | undefined) => {
    if (!file || busy) return;
    const problem = checkFile(file, kind);
    if (problem) return setError(problem);
    setError(null);
    setProgress(0);
    try {
      const r = await uploadFile(file, kind, setProgress);
      set(r.id, kind === "image" ? r.url : file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className={labelText}>{label}</span>
      <input type="hidden" name={name} value={chosen} />
      <input
        ref={input}
        type="file"
        hidden
        accept={(kind === "image" ? IMAGE_TYPES : VIDEO_TYPES).join(",")}
        onChange={(e) => send(e.target.files?.[0])}
      />
      {chosen ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-admin-line bg-white p-2.5">
          {kind === "image" && url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Current photo" className="h-20 w-32 rounded-lg object-cover" />
          ) : (
            <span className="flex h-20 w-32 items-center justify-center gap-1.5 rounded-lg bg-admin-soft px-2 text-center text-xs text-admin-900">
              {kind === "video" ? <Film aria-hidden className="size-4 shrink-0" /> : <ImagePlus aria-hidden className="size-4 shrink-0" />}
              <span className="line-clamp-2 break-all">{known?.filename ?? (kind === "video" ? preview ?? "Video uploaded" : "Photo uploaded")}</span>
            </span>
          )}
          {!disabled && (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-admin-line px-3 py-1.5 text-sm hover:bg-admin-soft">
                {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <RefreshCw aria-hidden className="size-4" />}
                {busy ? `Uploading ${progress}%` : "Replace"}
              </button>
              <button type="button" disabled={busy} onClick={() => set("", null)} className="inline-flex items-center gap-1.5 rounded-lg border border-admin-line px-3 py-1.5 text-sm text-danger-600 hover:bg-danger-50">
                <Trash2 aria-hidden className="size-4" /> Remove
              </button>
            </div>
          )}
        </div>
      ) : disabled ? (
        <p className={hintText}>None chosen.</p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            send(e.dataTransfer.files?.[0]);
          }}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            over ? "border-admin-teal bg-admin-soft" : "border-admin-line bg-white hover:border-admin-teal hover:bg-admin-soft/60"
          }`}
        >
          {busy ? <Loader2 aria-hidden className="size-6 animate-spin text-admin-teal" /> : <UploadCloud aria-hidden className="size-6 text-admin-teal" />}
          <span className="text-sm font-medium text-admin-900">{busy ? `Uploading… ${progress}%` : "Drop a file here or choose from computer"}</span>
          <span className="text-xs text-grey-500">
            {kind === "image" ? `JPG, PNG or WebP, up to ${MAX_MB.image} MB` : `MP4 or WebM, up to ${MAX_MB.video} MB`}
          </span>
          {busy && (
            <span className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-admin-line">
              <span className="block h-full bg-admin-teal transition-all" style={{ width: `${progress}%` }} />
            </span>
          )}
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

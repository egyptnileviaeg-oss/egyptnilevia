"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileDropZone } from "@/components/ui/FileDropZone";
import { makeVideoCovers } from "@/components/dashboard/VideoCovers";
import { saveMetaAction } from "./actions";

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"];
const VIDEO = ["video/mp4", "video/webm"];

type Result = { name: string; ok: boolean; message: string };

/** Uploads files one by one to `/api/media/upload`; the server checks every file again. */
export function Uploader({
  maxMb,
  onUploaded,
  video = false,
  folderId,
}: {
  maxMb: number;
  onUploaded?: (ids: string[]) => void;
  video?: boolean;
  folderId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const upload = async (files: File[]) => {
    const done: Result[] = [];
    const ids: string[] = [];
    for (const [i, file] of files.entries()) {
      setBusy(`Uploading ${i + 1} of ${files.length}: ${file.name}`);
      const body = new FormData();
      body.set("file", file);
      try {
        const res = await fetch(`/api/media/upload${video ? "?kind=video" : ""}`, { method: "POST", body });
        const json = (await res.json().catch(() => ({}))) as {
          id?: string;
          duplicate?: boolean;
          error?: string;
        };
        if (res.ok && json.id) {
          ids.push(json.id);
          if (folderId) await saveMetaAction(json.id, { folderId, tags: "" });
          done.push({
            name: file.name,
            ok: true,
            message: json.duplicate ? "already in the library" : "uploaded",
          });
        } else
          done.push({
            name: file.name,
            ok: false,
            message:
              json.error ??
              (res.status === 413
                ? "the file is larger than the server accepts"
                : `upload failed (server answered ${res.status})`),
          });
      } catch {
        done.push({ name: file.name, ok: false, message: "the connection failed" });
      }
    }
    setBusy(null);
    setResults(done);
    if (ids.length) {
      if (video) void makeVideoCovers();
      onUploaded?.(ids);
      router.refresh();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <FileDropZone
        label={video ? "Drop videos here" : "Drop photos here"}
        hint={
          video
            ? `MP4 or WebM, up to ${maxMb} MB each.`
            : `JPEG, PNG, WebP, AVIF or HEIC, up to ${maxMb} MB each, at least 320 × 200 pixels. Photos are converted to WebP in several sizes.`
        }
        browseLabel={video ? "Choose videos" : "Choose photos"}
        accept={video ? VIDEO : ACCEPT}
        maxBytes={maxMb * 1024 * 1024}
        multiple
        onFiles={upload}
        onReject={(bad) =>
          setResults(
            bad.map((b) => ({
              name: b.file.name,
              ok: false,
              message:
                b.reason === "size"
                  ? `larger than ${maxMb} MB`
                  : `not a supported ${video ? "video" : "image"} type`,
            })),
          )
        }
      />
      <div aria-live="polite" className="text-sm">
        {busy && <p className="text-grey-500">{busy}</p>}
        {!busy && results.length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {results.map((r, i) => (
              <li key={i} className={r.ok ? "text-success-600" : "text-danger-600"}>
                {r.name}: {r.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

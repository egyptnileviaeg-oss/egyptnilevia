import "server-only";

/**
 * Public URLs for stored media. Files are served from `/media/<key>` by the app (D-045) unless
 * MEDIA_PUBLIC_BASE_URL points to a CDN or bucket that mirrors the same keys.
 */
export type MediaRef = { storageKey: string; bucket: string; width?: number | null; height?: number | null };

export function mediaUrl(ref: MediaRef | null | undefined): string | null {
  if (!ref || ref.bucket !== "public") return null;
  const base = (process.env.MEDIA_PUBLIC_BASE_URL || "/media").replace(/\/+$/, "");
  return `${base}/${ref.storageKey.split("/").map(encodeURIComponent).join("/")}`;
}

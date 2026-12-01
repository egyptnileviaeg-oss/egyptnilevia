import "server-only";

/**
 * Public URLs for stored media. Uploads and variants arrive with the media library (Phase 7); until a
 * storage base URL is configured no image URL is produced and pages show their designed no-image state.
 */
export type MediaRef = { storageKey: string; bucket: string; width?: number | null; height?: number | null };

export function mediaUrl(ref: MediaRef | null | undefined): string | null {
  const base = process.env.MEDIA_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (!ref || ref.bucket !== "public" || !base) return null;
  return `${base}/${ref.storageKey.split("/").map(encodeURIComponent).join("/")}`;
}

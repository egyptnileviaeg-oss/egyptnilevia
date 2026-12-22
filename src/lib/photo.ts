/**
 * Responsive sources for uploaded photos (D-073). Every upload is stored as WebP at its main size plus
 * 480, 960 and 1600 px copies named `<name>-<width>.webp` (server/modules/media/library.ts), so the
 * browser can pick the smallest file that fits. If a copy is missing, the media route sends the main file.
 */
export const PHOTO_WIDTHS = [480, 960, 1600] as const;
/** Main files are at most this wide; used when a photo's own width is not known. */
const MAIN_MAX = 2400;

export function photoSrcSet(url: string, width?: number | null): string | undefined {
  if (!/\/images\/[^/]+\/[^/?]+\.webp$/.test(url)) return undefined;
  const main = width ?? MAIN_MAX;
  const copies = PHOTO_WIDTHS.filter((w) => w < main);
  if (copies.length === 0) return undefined;
  const base = url.slice(0, -".webp".length);
  return [...copies.map((w) => `${base}-${w}.webp ${w}w`), `${url} ${main}w`].join(", ");
}

/** One fixed-size copy, for places where a `srcset` cannot be used (small thumbnails). */
export function photoAt(url: string, width: (typeof PHOTO_WIDTHS)[number], mainWidth?: number | null): string {
  if (!photoSrcSet(url, mainWidth) || (mainWidth ?? MAIN_MAX) <= width) return url;
  return `${url.slice(0, -".webp".length)}-${width}.webp`;
}

/**
 * Phones have two or three times as many pixels as a photo needs to look sharp. For photos that fill a
 * phone screen this asks for the 960 px copy (still over twice the screen width) instead of the 1600 px one.
 */
export function photoSizes(sizes: string): string {
  return /(^|\s)(100|9\d)vw$/.test(sizes) ? `(max-width: 767px) 72vw, ${sizes}` : sizes;
}

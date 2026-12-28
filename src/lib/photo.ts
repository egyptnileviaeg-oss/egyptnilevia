import { preload } from "react-dom";

/**
 * Responsive sources for uploaded photos (D-073). Every upload is stored as WebP at its main size plus
 * 480, 768, 960 and 1600 px copies named `<name>-<width>.webp` (server/modules/media/library.ts), so the
 * browser can pick the smallest file that fits. If a copy is missing, the media route makes it (D-082).
 */
export const PHOTO_WIDTHS = [480, 768, 960, 1600] as const;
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
 * phone screen this asks for the 768 px copy (still about twice the screen width) instead of the 1600 px one.
 */
export function photoSizes(sizes: string): string {
  return /(^|\s)(100|9\d)vw$/.test(sizes) ? `(max-width: 767px) 68vw, ${sizes}` : sizes;
}

/** Address of an uploaded video's cover picture, stored beside the video file (D-082). */
export function videoCover(video: string): string {
  return video.replace(/\.(mp4|webm)$/, ".webp");
}

/**
 * Tells the browser about a page's main photo at the top of the HTML, so it starts loading before the
 * rest of the page has arrived (D-082). `sizes` must be the same text the `<img>` uses.
 */
export function preloadPhoto(image: { url: string; width?: number | null }, sizes: string, media?: string) {
  preload(image.url, {
    as: "image",
    imageSrcSet: photoSrcSet(image.url, image.width),
    imageSizes: photoSizes(sizes),
    fetchPriority: "high",
    media,
  });
}

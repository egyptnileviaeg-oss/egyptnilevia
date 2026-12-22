import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/modules/media/urls";
import { pickTranslation } from "./queries";
import { CONTENT_TAG } from "./index";

/**
 * Media for the homepage hero and photo sections: `posterAssetId` (desktop photo / video poster),
 * `mobileAssetId` (phone photo) and `videoAssetId`.
 */
export async function getHeroMedia(settings: Record<string, unknown>, locale: Locale) {
  const id = (k: string) => (typeof settings[k] === "string" && settings[k] ? (settings[k] as string) : null);
  return heroMedia(id("posterAssetId"), id("videoAssetId"), id("mobileAssetId"), locale);
}

async function heroMedia(posterId: string | null, videoId: string | null, mobileId: string | null, locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const ids = [posterId, videoId, mobileId].filter((x): x is string => !!x);
  const assets = ids.length
    ? await db.mediaAsset.findMany({
        where: { id: { in: ids }, deletedAt: null },
        select: { id: true, storageKey: true, bucket: true, mimeType: true, width: true, translations: true },
      })
    : [];
  const poster = assets.find((a) => a.id === posterId);
  const mobile = assets.find((a) => a.id === mobileId);
  const mobileUrl = mediaUrl(mobile);
  const video = assets.find((a) => a.id === videoId);
  const posterUrl = mediaUrl(poster);
  const videoUrl = mediaUrl(video);
  return {
    poster: posterUrl ? { url: posterUrl, width: poster?.width ?? null, alt: pickTranslation<{ alt?: string }>(poster?.translations, locale)?.alt ?? "" } : null,
    mobile: mobileUrl ? { url: mobileUrl, width: mobile?.width ?? null, alt: pickTranslation<{ alt?: string }>(mobile?.translations, locale)?.alt ?? "" } : null,
    video: videoUrl && video ? { url: videoUrl, type: video.mimeType } : null,
  };
}

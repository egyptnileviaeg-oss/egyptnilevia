import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/modules/media/urls";
import { pickTranslation } from "./queries";
import { CONTENT_TAG } from "./index";

/** Poster image and optional video for the homepage hero (`settings.posterAssetId`, `settings.videoAssetId`). */
export async function getHeroMedia(settings: Record<string, unknown>, locale: Locale) {
  const poster = typeof settings.posterAssetId === "string" ? settings.posterAssetId : null;
  const video = typeof settings.videoAssetId === "string" ? settings.videoAssetId : null;
  return heroMedia(poster, video, locale);
}

async function heroMedia(posterId: string | null, videoId: string | null, locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const ids = [posterId, videoId].filter((x): x is string => !!x);
  const assets = ids.length
    ? await db.mediaAsset.findMany({
        where: { id: { in: ids }, deletedAt: null },
        select: { id: true, storageKey: true, bucket: true, mimeType: true, translations: true },
      })
    : [];
  const poster = assets.find((a) => a.id === posterId);
  const video = assets.find((a) => a.id === videoId);
  const posterUrl = mediaUrl(poster);
  const videoUrl = mediaUrl(video);
  return {
    poster: posterUrl ? { url: posterUrl, alt: pickTranslation<{ alt?: string }>(poster?.translations, locale)?.alt ?? "" } : null,
    video: videoUrl && video ? { url: videoUrl, type: video.mimeType } : null,
  };
}

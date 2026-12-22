import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

type Tx = Prisma.TransactionClient | typeof db;

/**
 * Records which content uses which media file (Phase 7), so a file in use cannot be moved to the Trash.
 * Product and destination photos are tracked by their own relations; everything else goes through here.
 */
export async function setMediaUsage(
  tx: Tx,
  entityType: string,
  entityId: string,
  fields: Record<string, string | null | undefined>,
) {
  for (const [field, assetId] of Object.entries(fields)) {
    await tx.mediaUsage.deleteMany({ where: { entityType, entityId, field } });
    if (assetId) await tx.mediaUsage.create({ data: { assetId, entityType, entityId, field } });
  }
}

export async function clearMediaUsage(tx: Tx, entityType: string, entityId: string) {
  await tx.mediaUsage.deleteMany({ where: { entityType, entityId } });
}

/** Every relation that shows a file on the website. `usages` covers homepage, pages, articles and lists. */
export const USE_COUNTS = {
  productGallery: true,
  productCovers: true,
  destinationHeros: true,
  destinationBanners: true,
  categoryCovers: true,
  guideItems: true,
  guideOgImages: true,
  usages: true,
} as const;

/**
 * How many places outside those relations use a file: page banners, logos, the mega menu and Premium
 * Transfers keep their photos in company settings.
 */
export async function settingUses(assetId: string): Promise<number> {
  const rows = await db.companySetting.findMany({ select: { value: true } });
  return rows.filter((r) => JSON.stringify(r.value ?? null).includes(assetId)).length;
}

/** Number of places that use a file, or null when it does not exist. */
export async function countUses(assetId: string): Promise<number | null> {
  const a = await db.mediaAsset.findUnique({
    where: { id: assetId },
    select: { _count: { select: USE_COUNTS } },
  });
  if (!a) return null;
  return Object.values(a._count).reduce((n, x) => n + x, 0) + (await settingUses(assetId));
}

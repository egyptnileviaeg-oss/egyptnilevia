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

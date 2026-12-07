import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Featured experiences in the desktop Tours mega menu (D-064). Stored as one company setting that
 * references existing products by id, so no tour data is copied. Separate from the homepage's
 * featured tours (Product.isFeatured).
 */
export const MEGA_MENU_KEY = "nav.megaMenu";

export type MegaMenuConfig = { limit: number; items: { productId: string; assetId: string | null }[] };

const schema = z.object({
  limit: z.coerce.number().int().min(1).max(6).default(3),
  items: z
    .array(z.object({ productId: z.string().min(1).max(32), assetId: z.string().max(32).nullable().default(null) }))
    .max(12)
    .default([]),
});

export function parseMegaMenu(value: unknown): MegaMenuConfig {
  const r = schema.safeParse(value ?? {});
  return r.success ? r.data : { limit: 3, items: [] };
}

export async function getMegaMenuForEdit(actor: StaffActor) {
  authorize(actor, "content:view");
  const [row, products] = await Promise.all([
    db.companySetting.findUnique({ where: { key: MEGA_MENU_KEY } }),
    db.product.findMany({
      where: { deletedAt: null },
      orderBy: [{ type: "asc" }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        type: true,
        status: true,
        coverAsset: { select: { storageKey: true, bucket: true } },
        translations: { where: { locale: "en" }, select: { title: true, summary: true, slug: true } },
        primaryDestination: { select: { translations: { where: { locale: "en" }, select: { name: true } } } },
      },
    }),
  ]);
  return {
    config: parseMegaMenu(row?.value),
    products: products.map((p) => ({
      id: p.id,
      code: p.code,
      type: p.type,
      published: p.status === "PUBLISHED",
      title: p.translations[0]?.title ?? p.code,
      summary: p.translations[0]?.summary ?? "",
      city: p.primaryDestination.translations[0]?.name ?? "",
      image: mediaUrl(p.coverAsset),
    })),
  };
}

export async function saveMegaMenu(actor: StaffActor, raw: unknown) {
  authorize(actor, "content:publish");
  const input = schema.parse(raw);
  const ids = input.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new EditError("An experience is listed twice.");
  const found = await db.product.count({ where: { id: { in: ids }, deletedAt: null } });
  if (found !== ids.length) throw new EditError("A chosen experience no longer exists. Reload the page.");
  const assets = input.items.map((i) => i.assetId).filter((x): x is string => !!x);
  if (assets.length && (await db.mediaAsset.count({ where: { id: { in: assets }, kind: "IMAGE", deletedAt: null } })) !== new Set(assets).size)
    throw new EditError("A chosen photo no longer exists.");
  await db.companySetting.upsert({
    where: { key: MEGA_MENU_KEY },
    create: { key: MEGA_MENU_KEY, value: input, updatedById: actor.userId },
    update: { value: input, updatedById: actor.userId },
  });
  await audit({ actorId: actor.userId, action: "nav.megaMenu", entityType: "CompanySetting", entityId: MEGA_MENU_KEY, after: { items: ids.length, limit: input.limit }, ipAddress: actor.ipAddress });
}

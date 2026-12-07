import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Header and footer logos managed in the Homepage Builder (D-067). One company setting holds the
 * uploaded photo ids and display heights; with nothing uploaded the brand artwork in /public/brand is used.
 */
export const LOGOS_KEY = "brand.logos";

const slot = z.object({
  assetId: z.string().max(32).nullable().default(null),
  mobileAssetId: z.string().max(32).nullable().default(null),
  height: z.coerce.number().int().min(16).max(160).default(36),
  mobileHeight: z.coerce.number().int().min(16).max(120).default(30),
});
const schema = z.object({
  header: slot.default({ assetId: null, mobileAssetId: null, height: 36, mobileHeight: 30 }),
  footer: slot.default({ assetId: null, mobileAssetId: null, height: 104, mobileHeight: 80 }),
});
export type LogoConfig = z.infer<typeof schema>;
export type LogoSlotView = { src: string | null; mobileSrc: string | null; height: number; mobileHeight: number; width: number | null; mobileWidth: number | null };
export type LogosView = { header: LogoSlotView; footer: LogoSlotView };

export function parseLogos(value: unknown): LogoConfig {
  const r = schema.safeParse(value ?? {});
  return r.success ? r.data : schema.parse({});
}

/** Public: the uploaded logos with their addresses and sizes (null src = use the brand artwork). */
export async function readLogos(): Promise<LogosView> {
  const row = await db.companySetting.findUnique({ where: { key: LOGOS_KEY } });
  const cfg = parseLogos(row?.value);
  const ids = [cfg.header.assetId, cfg.header.mobileAssetId, cfg.footer.assetId, cfg.footer.mobileAssetId].filter((x): x is string => !!x);
  const assets = ids.length
    ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, storageKey: true, bucket: true, width: true, height: true } })
    : [];
  const pick = (id: string | null, h: number) => {
    const a = assets.find((x) => x.id === id);
    const src = a ? mediaUrl(a) : null;
    return { src: src ?? null, width: a?.width && a.height ? Math.round((a.width / a.height) * h) : null };
  };
  const view = (s: LogoConfig["header"]): LogoSlotView => {
    const d = pick(s.assetId, s.height);
    const m = pick(s.mobileAssetId, s.mobileHeight);
    return { src: d.src, width: d.width, mobileSrc: m.src, mobileWidth: m.width, height: s.height, mobileHeight: s.mobileHeight };
  };
  return { header: view(cfg.header), footer: view(cfg.footer) };
}

export async function getLogosForEdit(actor: StaffActor) {
  authorize(actor, "content:view");
  const row = await db.companySetting.findUnique({ where: { key: LOGOS_KEY } });
  return parseLogos(row?.value);
}

export async function saveLogos(actor: StaffActor, raw: unknown) {
  authorize(actor, "content:publish");
  const value = schema.parse(raw);
  const ids = [value.header.assetId, value.header.mobileAssetId, value.footer.assetId, value.footer.mobileAssetId].filter((x): x is string => !!x);
  if (ids.length) {
    const found = await db.mediaAsset.count({ where: { id: { in: ids }, deletedAt: null, kind: "IMAGE" } });
    if (found !== new Set(ids).size) throw new Error("A chosen logo file no longer exists. Upload it again.");
  }
  await db.companySetting.upsert({
    where: { key: LOGOS_KEY },
    create: { key: LOGOS_KEY, value, updatedById: actor.userId },
    update: { value, updatedById: actor.userId },
  });
  await audit({ actorId: actor.userId, action: "brand.logos", entityType: "CompanySetting", entityId: LOGOS_KEY, after: value, ipAddress: actor.ipAddress });
}

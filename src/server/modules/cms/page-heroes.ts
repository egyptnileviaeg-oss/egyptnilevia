import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Top-banner photos for the landing pages, managed in the Homepage Builder. One company setting maps
 * each page to an uploaded photo; destination banners live on the destination itself (bannerAssetId).
 * A page with no photo falls back to its own default (for example the About page's main photo).
 */
export const PAGE_HEROES_KEY = "brand.pageHeroes";

export const PAGE_HERO_SLOTS = [
  { key: "tours", label: "All Tours", path: "/tours" },
  { key: "excursions", label: "All Excursions", path: "/excursions" },
  { key: "cruises", label: "Nile Cruises", path: "/nile-cruises" },
  { key: "tailorMade", label: "Tailor Made", path: "/tailor-made-tours" },
  { key: "redSea", label: "Red Sea (theme)", path: "/red-sea" },
  { key: "deserts", label: "Deserts (theme)", path: "/deserts" },
  { key: "nile", label: "The Nile (theme)", path: "/the-nile" },
  { key: "heritage", label: "Heritage (theme)", path: "/heritage" },
  { key: "travelGuide", label: "Travel Guide", path: "/travel-guide" },
  { key: "tourCalendar", label: "Tour Calendar", path: "/tour-calendar" },
  { key: "about", label: "About", path: "/about" },
  { key: "contact", label: "Contact", path: "/contact" },
  { key: "premiumTransfers", label: "Premium Transfers", path: "/premium-transfers" },
  { key: "signIn", label: "Customer sign-in (background)", path: "/login" },
  { key: "newsletter", label: "Newsletter band (background)", path: "/" },
] as const;
export type PageHeroKey = (typeof PAGE_HERO_SLOTS)[number]["key"];

const id = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().max(32).nullable());
const schema = z.object({
  pages: z.record(z.string(), id).default({}),
  destinations: z.record(z.string(), id).default({}),
});

export type PageHeroesEdit = {
  pages: Record<string, string | null>;
  destinations: { id: string; name: string; bannerAssetId: string | null; cardAssetId: string | null }[];
};

function pagesOf(value: unknown): Record<string, string | null> {
  const r = z.record(z.string(), id).safeParse(value ?? {});
  const known = new Set<string>(PAGE_HERO_SLOTS.map((s) => s.key));
  return r.success ? Object.fromEntries(Object.entries(r.data).filter(([k]) => known.has(k))) : {};
}

/** Public: the uploaded banner of one landing page, as an image the page header can show. */
export async function readPageHero(key: PageHeroKey) {
  const row = await db.companySetting.findUnique({ where: { key: PAGE_HEROES_KEY } });
  const assetId = pagesOf(row?.value)[key];
  if (!assetId) return null;
  const a = await db.mediaAsset.findFirst({
    where: { id: assetId, deletedAt: null },
    select: { storageKey: true, bucket: true, width: true, height: true, focalX: true, focalY: true },
  });
  const url = mediaUrl(a);
  if (!a || !url) return null;
  const fx = a.focalX == null ? null : Number(a.focalX);
  const fy = a.focalY == null ? null : Number(a.focalY);
  return {
    url,
    alt: "",
    width: a.width ?? null,
    height: a.height ?? null,
    position: fx !== null && fy !== null ? `${Math.round(fx * 100)}% ${Math.round(fy * 100)}%` : null,
  };
}

export async function getPageHeroesForEdit(actor: StaffActor): Promise<PageHeroesEdit> {
  authorize(actor, "content:view");
  const [row, dests] = await Promise.all([
    db.companySetting.findUnique({ where: { key: PAGE_HEROES_KEY } }),
    db.destination.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
      select: { id: true, key: true, bannerAssetId: true, heroAssetId: true, translations: { where: { locale: "en" }, select: { name: true } } },
    }),
  ]);
  return {
    pages: pagesOf(row?.value),
    destinations: dests.map((d) => ({
      id: d.id,
      name: d.translations[0]?.name ?? d.key,
      bannerAssetId: d.bannerAssetId,
      cardAssetId: d.heroAssetId,
    })),
  };
}

export async function savePageHeroes(actor: StaffActor, raw: unknown) {
  authorize(actor, "content:publish");
  const input = schema.parse(raw);
  const pages = pagesOf(input.pages);
  const ids = [...Object.values(pages), ...Object.values(input.destinations)].filter((x): x is string => !!x);
  if (ids.length) {
    const found = await db.mediaAsset.count({ where: { id: { in: ids }, deletedAt: null, kind: "IMAGE" } });
    if (found !== new Set(ids).size) throw new Error("A chosen photo no longer exists. Upload it again.");
  }
  await db.$transaction(async (tx) => {
    await tx.companySetting.upsert({
      where: { key: PAGE_HEROES_KEY },
      create: { key: PAGE_HEROES_KEY, value: pages, updatedById: actor.userId },
      update: { value: pages, updatedById: actor.userId },
    });
    for (const [destId, assetId] of Object.entries(input.destinations))
      await tx.destination.updateMany({ where: { id: destId, deletedAt: null }, data: { bannerAssetId: assetId } });
  });
  await audit({ actorId: actor.userId, action: "brand.pageHeroes", entityType: "CompanySetting", entityId: PAGE_HEROES_KEY, after: input, ipAddress: actor.ipAddress });
}

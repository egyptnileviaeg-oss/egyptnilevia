import type { PrismaClient } from "../../src/generated/prisma/client";
import { locales } from "../../src/i18n/config";
import { richTextFromText } from "../../src/lib/content/rich-text";
import { ITEMS, PLACES } from "./phrases";
import type { CatalogEntry } from "./types";
import { EXCURSIONS } from "./excursions";
import { TOURS } from "./tours";

/**
 * Adds the starter catalogue (D-058). A product is created only when its code does not exist yet, so
 * anything staff edit or delete in the dashboard is never overwritten by a later deploy.
 */
export async function importCatalog(db: PrismaClient) {
  const [dests, cats] = await Promise.all([
    db.destination.findMany({ select: { id: true, key: true } }),
    db.category.findMany({ select: { id: true, key: true } }),
  ]);
  const destId = new Map(dests.map((d) => [d.key, d.id]));
  const catId = new Map(cats.map((c) => [c.key, c.id]));
  let created = 0;
  const all = [...TOURS, ...EXCURSIONS] as CatalogEntry[];
  // Fail loudly on a typo instead of showing a raw key on the site.
  for (const p of all)
    for (const k of [...p.included, ...p.excluded, ...p.stops])
      if (!ITEMS[k] && !PLACES[k]) throw new Error(`Unknown phrase "${k}" in ${p.code}`);
  for (const p of all) {
    if (await db.product.findUnique({ where: { code: p.code }, select: { id: true } })) continue;
    const dest = destId.get(p.destination);
    if (!dest) throw new Error(`Unknown destination ${p.destination} for ${p.code}`);
    const now = new Date();
    await db.product.create({
      data: {
        code: p.code,
        type: p.type,
        primaryDestinationId: dest,
        durationMinutes: p.hours ? Math.round(p.hours * 60) : null,
        durationDays: p.days ?? null,
        pricingModel: p.perGroup ? "PER_GROUP" : "PER_PERSON",
        status: "PUBLISHED",
        publishedAt: now,
        needsReview: true,
        provenance: { source: p.source, note: "Facts from a public listing; wording original." },
        destinations: { create: [{ destinationId: dest }] },
        categories: {
          create: p.categories.flatMap((k) => (catId.has(k) ? [{ categoryId: catId.get(k)! }] : [])),
        },
        priceTiers: {
          create: [
            ...(p.adult != null ? [{ paxType: "ADULT" as const, amount: p.adult, label: "Adult" }] : []),
            ...(p.child != null ? [{ paxType: "CHILD" as const, amount: p.child, label: "Child" }] : []),
          ],
        },
        itinerary: {
          create: p.stops.map((s, i) => ({
            sortOrder: i,
            translations: Object.fromEntries(
              locales.map((l) => [l, { title: PLACES[s]![l], text: "", status: "PUBLISHED" }]),
            ),
          })),
        },
        translations: {
          create: locales.map((l) => ({
            locale: l,
            title: p.text[l].title,
            slug: p.slug,
            summary: p.text[l].summary,
            description: richTextFromText(p.text[l].description) ?? undefined,
            included: p.included.map((k) => ITEMS[k]![l]),
            excluded: p.excluded.map((k) => ITEMS[k]![l]),
            seoTitle: p.text[l].title.slice(0, 160),
            seoDescription: p.text[l].summary.slice(0, 320),
            status: "PUBLISHED" as const,
          })),
        },
      },
    });
    created++;
  }
  return created;
}

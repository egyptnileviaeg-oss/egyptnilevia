import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { getProductForEdit, saveProductTranslation } from "@/server/modules/catalog-admin/products";
import { getArticleForEdit, getPageForEdit, saveArticleText, savePageText } from "@/server/modules/cms/documents";
import { uniqueSlug } from "@/server/modules/content/slugs";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { hashFields, translateFields, translationEnabled, type Fields } from "./engine";

/**
 * "Translate into All Languages" for products (tours, excursions, Nile cruises), blog articles and website
 * pages (D-070). English is the source. Each language is translated from the saved English text and saved as
 * a draft for review; a language that is already live stays live with the new text. Prices, durations,
 * codes and addresses are not sent: they are shared by all languages. Translations that someone edited by
 * hand are only replaced after the editor confirms.
 */
export const TRANSLATABLE = ["product", "article", "page"] as const;
export type TranslatableKind = (typeof TRANSLATABLE)[number];
export type LangState = "missing" | "manual" | "translated" | "outdated" | "edited";
export type LangStatus = { locale: Locale; state: LangState; live: boolean };

type Snapshot = { fields: Fields; status: string | null; slug: string };
type Adapter = {
  context: string;
  read: (actor: StaffActor, id: string) => Promise<Partial<Record<Locale, Snapshot>>>;
  write: (actor: StaffActor, id: string, locale: Locale, texts: Fields, before: Snapshot | undefined, en: Snapshot) => Promise<void>;
};

const PRODUCT_TEXT = [
  "title", "summary", "description", "included", "excluded", "importantInfo",
  "requirements", "meetingInfo", "cancellationPolicy", "seoTitle", "seoDescription",
] as const;
const DOC_TEXT = ["title", "excerpt", "body", "seoTitle", "seoDescription", "focusKeyword"] as const;

async function productSnapshots(actor: StaffActor, id: string) {
  const p = await getProductForEdit(actor, id);
  if (!p) throw new EditError("This product no longer exists.");
  const assetIds = [p.cover?.id, ...p.gallery.map((g) => g.id)].filter((x): x is string => !!x);
  const assets = await db.mediaAsset.findMany({ where: { id: { in: assetIds } }, select: { id: true, translations: true } });
  const out: Partial<Record<Locale, Snapshot>> = {};
  for (const l of locales) {
    const t = p.translations[l];
    const f: Fields = {};
    for (const k of PRODUCT_TEXT) f[`t.${k}`] = t?.[k] ?? "";
    for (const s of p.itinerary) {
      f[`stop.${s.id}.title`] = s.translations[l]?.title ?? "";
      f[`stop.${s.id}.text`] = s.translations[l]?.text ?? "";
    }
    for (const o of p.options) {
      f[`opt.${o.id}.name`] = o.translations[l]?.name ?? "";
      f[`opt.${o.id}.description`] = o.translations[l]?.description ?? "";
    }
    for (const a of assets) f[`alt.${a.id}`] = ((a.translations ?? {}) as Record<string, { alt?: string }>)[l]?.alt ?? "";
    if (t || Object.values(f).some(Boolean)) out[l] = { fields: f, status: t?.status ?? null, slug: t?.slug ?? "" };
  }
  return out;
}

function pick(texts: Fields, prefix: string) {
  return Object.fromEntries(
    Object.entries(texts)
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, v]) => [k.slice(prefix.length), v]),
  );
}

const ADAPTERS: Record<TranslatableKind, Adapter> = {
  product: {
    context: "a tour, excursion or Nile cruise page (title, summary, description, inclusions, itinerary, extras, photo alt texts)",
    read: productSnapshots,
    async write(actor, id, locale, texts, before, en) {
      const slug = before?.slug || (await uniqueSlug("product", locale, en.slug, id));
      await saveProductTranslation(actor, id, locale, {
        ...pick(texts, "t."),
        slug,
        status: before?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
      });
      const merge = (json: Prisma.JsonValue, entry: Record<string, string>) => {
        const all = (json ?? {}) as Record<string, Record<string, string>>;
        return { ...all, [locale]: { ...(all[locale] ?? {}), ...entry } } as Prisma.InputJsonValue;
      };
      await db.$transaction(async (tx) => {
        for (const s of await tx.itineraryStop.findMany({ where: { productId: id } })) {
          const title = texts[`stop.${s.id}.title`];
          if (title === undefined) continue;
          await tx.itineraryStop.update({
            where: { id: s.id },
            data: { translations: merge(s.translations, { title, text: texts[`stop.${s.id}.text`] ?? "" }) },
          });
        }
        for (const o of await tx.productOption.findMany({ where: { productId: id } })) {
          const name = texts[`opt.${o.id}.name`];
          if (name === undefined) continue;
          await tx.productOption.update({
            where: { id: o.id },
            data: { translations: merge(o.translations, { name, description: texts[`opt.${o.id}.description`] ?? "" }) },
          });
        }
        // Photo descriptions (alt texts) need the media right; without it they are left as they are.
        if (hasPermission(actor.permissions, "media:edit"))
          for (const [k, alt] of Object.entries(pick(texts, "alt."))) {
            const a = await tx.mediaAsset.findUnique({ where: { id: k }, select: { translations: true } });
            if (a && alt) await tx.mediaAsset.update({ where: { id: k }, data: { translations: merge(a.translations, { alt }) } });
          }
      });
    },
  },
  article: docAdapter("article", "a travel blog article"),
  page: docAdapter("page", "a page of the travel company's website"),
};

function docAdapter(kind: "article" | "page", context: string): Adapter {
  return {
    context,
    async read(actor, id) {
      const d = kind === "article" ? await getArticleForEdit(actor, id) : await getPageForEdit(actor, id);
      if (!d) throw new EditError("This item no longer exists.");
      const out: Partial<Record<Locale, Snapshot>> = {};
      for (const [l, t] of Object.entries(d.texts) as [Locale, NonNullable<(typeof d.texts)[Locale]>][]) {
        const f: Fields = {};
        for (const k of DOC_TEXT) if (kind === "article" || (k !== "excerpt" && k !== "focusKeyword")) f[k] = (t[k] as string) ?? "";
        out[l] = { fields: f, status: t.status, slug: t.slug };
      }
      return out;
    },
    async write(actor, id, locale, texts, before, en) {
      const prev = before ? ((await (kind === "article" ? getArticleForEdit(actor, id) : getPageForEdit(actor, id)))?.texts[locale] ?? null) : null;
      const slug = before?.slug || (await uniqueSlug(kind, locale, en.slug, id));
      const payload = {
        ...texts,
        slug,
        status: before?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
        canonicalUrl: prev?.canonicalUrl ?? "",
        noindex: prev?.noindex ?? false,
        legalReviewed: prev?.legalReviewed ?? false,
      };
      if (kind === "article") await saveArticleText(actor, id, locale, payload);
      else await savePageText(actor, id, locale, payload);
    },
  };
}

function adapter(kind: string): Adapter {
  if (!(TRANSLATABLE as readonly string[]).includes(kind)) throw new EditError("This content cannot be translated.");
  return ADAPTERS[kind as TranslatableKind];
}

const ENTITY = { product: "Product", article: "Article", page: "Page" } as const;
const hasText = (f: Fields) => Object.values(f).some((v) => v.trim());

/** Per language: missing, manual (typed by hand), translated, outdated (English changed) or edited after translation. */
export async function translationOverview(actor: StaffActor, kind: string, id: string) {
  const a = adapter(kind);
  const snaps = await a.read(actor, id);
  const en = snaps.en;
  const sync = await db.translationSync.findMany({ where: { entityType: ENTITY[kind as TranslatableKind], entityId: id } });
  const source = en ? hashFields(en.fields) : "";
  const languages: LangStatus[] = locales
    .filter((l) => l !== "en")
    .map((l) => {
      const s = snaps[l];
      const row = sync.find((r) => r.locale === l);
      const live = s?.status === "PUBLISHED";
      if (!s || !hasText(s.fields)) return { locale: l, state: "missing", live };
      if (!row) return { locale: l, state: "manual", live };
      if (row.targetHash !== hashFields(s.fields)) return { locale: l, state: "edited", live };
      return { locale: l, state: row.sourceHash === source ? "translated" : "outdated", live };
    });
  return { enabled: translationEnabled(), hasEnglish: !!en && hasText(en.fields), languages };
}

/**
 * Translates the saved English text into one language. When that language has text written or changed by
 * hand, nothing happens unless `overwrite` is set: the answer then says a confirmation is needed.
 */
export async function translateInto(
  actor: StaffActor,
  kind: string,
  id: string,
  locale: string,
  overwrite: boolean,
): Promise<{ needsConfirm: boolean; check: string[] }> {
  const a = adapter(kind);
  authorize(actor, kind === "product" ? "product:edit" : "content:edit");
  if (locale === "en" || !(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const l = locale as Locale;
  const snaps = await a.read(actor, id);
  const en = snaps.en;
  if (!en || !en.fields[kind === "product" ? "t.title" : "title"]?.trim())
    throw new EditError("Save the English text first: translations are made from it.");
  const entityType = ENTITY[kind as TranslatableKind];
  const before = snaps[l];
  if (before && hasText(before.fields) && !overwrite) {
    const row = await db.translationSync.findUnique({
      where: { entityType_entityId_locale: { entityType, entityId: id, locale: l } },
    });
    if (!row || row.targetHash !== hashFields(before.fields)) return { needsConfirm: true, check: [] };
  }
  const { texts, check } = await translateFields(en.fields, l, a.context);
  await a.write(actor, id, l, texts, before, en);
  // Hash what was actually saved (the services trim and normalise), so "edited" means edited by a person.
  const saved = (await a.read(actor, id))[l];
  const data = { sourceHash: hashFields(en.fields), targetHash: hashFields(saved?.fields ?? texts) };
  await db.translationSync.upsert({
    where: { entityType_entityId_locale: { entityType, entityId: id, locale: l } },
    create: { entityType, entityId: id, locale: l, ...data },
    update: data,
  });
  await audit({ actorId: actor.userId, action: "translation.auto", entityType, entityId: id, after: { locale: l }, ipAddress: actor.ipAddress });
  return { needsConfirm: false, check: check.map(label) };
}

function label(key: string) {
  if (key.startsWith("stop.")) return "an itinerary stop";
  if (key.startsWith("opt.")) return "an extra";
  if (key.startsWith("alt.")) return "a photo description";
  return key.replace(/^t\./, "").replace(/([A-Z])/g, " $1").toLowerCase();
}

/** Translates loose fields for editors that keep every language in the form (FAQs and other collections). */
export async function translateLooseFields(actor: StaffActor, fields: Fields, locale: string, context: string) {
  if (!actor.permissions.size) throw new EditError("You cannot translate here.");
  if (locale === "en" || !(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const clean = Object.fromEntries(Object.entries(fields).slice(0, 40).map(([k, v]) => [k.slice(0, 64), String(v).slice(0, 20000)]));
  return translateFields(clean, locale as Locale, context.slice(0, 120));
}

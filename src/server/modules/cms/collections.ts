import "server-only";
import { z } from "zod";
import { Prisma, type PublishStatus } from "@/generated/prisma/client";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { clearMediaUsage, setMediaUsage } from "@/server/modules/media/usage";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";

/**
 * Small content collections edited in one generic dashboard screen (Phase 7, D-051): FAQs, testimonials,
 * reels, banners, menu links, article categories, tags and authors. Each collection declares its fields;
 * one service validates, saves, records media usage and writes the audit log for all of them.
 */

export type FieldType =
  "text" | "textarea" | "number" | "select" | "date" | "checkbox" | "image" | "video" | "gallery" | "videos";
export type Option = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type: FieldType;
  max?: number;
  hint?: string;
  required?: boolean;
  options?: Option[];
};
export type Item = {
  id: string;
  summary: string;
  values: Record<string, string>;
  text: Partial<Record<Locale, Record<string, string>>>;
};
export type CollectionView = {
  name: CollectionName;
  title: string;
  description: string;
  canEdit: boolean;
  canPublish: boolean;
  fields: Field[];
  localized: Field[];
  items: Item[];
};

type Area = "content" | "marketing";
type Values = Record<string, string>;
type Texts = Partial<Record<Locale, Values>>;
type Def = {
  title: string;
  description: string;
  area: Area;
  fields: (opts: Record<string, Option[]>) => Field[];
  localized: Field[];
  options?: () => Promise<Record<string, Option[]>>;
  list: () => Promise<Item[]>;
  /** Writes the row; returns its id. `published` says whether the row is (or was) live. */
  save: (tx: Prisma.TransactionClient, id: string | null, v: Values, t: Texts) => Promise<string>;
  isPublished: (id: string) => Promise<boolean>;
  remove: (tx: Prisma.TransactionClient, id: string) => Promise<void>;
  entity: string;
  /** For collections not stored in their own table: writes the new order (ids, first to last). */
  reorder?: (tx: Prisma.TransactionClient, ids: string[]) => Promise<void>;
};

const STATUS: Field = {
  name: "status",
  label: "Status",
  type: "select",
  options: [
    { value: "DRAFT", label: "Draft (hidden)" },
    { value: "PUBLISHED", label: "Published" },
  ],
};
const ORDER: Field = { name: "sortOrder", label: "Order", type: "number", hint: "Lower numbers come first." };
const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ar: "Arabic",
  ru: "Russian",
  it: "Italian",
  de: "German",
  zh: "Chinese",
  es: "Spanish",
  fr: "French",
  pt: "Portuguese",
  tr: "Turkish",
};

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const jsonTexts = (value: unknown): Texts => {
  const src = (value ?? {}) as Record<string, Record<string, unknown>>;
  const out: Texts = {};
  for (const l of locales) {
    const e = src[l];
    if (e && typeof e === "object")
      out[l] = Object.fromEntries(
        Object.entries(e)
          .filter(([k]) => k !== "status")
          .map(([k, x]) => [k, str(x)]),
      );
  }
  return out;
};
/** A language is live once every required text is filled in; partial languages are kept as drafts. */
function toJsonTexts(t: Texts, fields: Field[]) {
  const out: Record<string, Record<string, string>> = {};
  for (const l of locales) {
    const e = t[l];
    if (!e || !Object.values(e).some(Boolean)) continue;
    const complete = fields.filter((f) => f.required).every((f) => e[f.name]);
    out[l] = { ...e, status: complete ? "PUBLISHED" : "DRAFT" };
  }
  return out;
}
const asStatus = (v: string): PublishStatus => (v === "PUBLISHED" ? "PUBLISHED" : "DRAFT");
const int = (v: string) => (v === "" ? 0 : Number.parseInt(v, 10) || 0);
const orNull = (v: string) => v || null;
const date = (v: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

async function exists(table: "image" | "video", id: string) {
  return (
    (await db.mediaAsset.count({
      where: { id, deletedAt: null, kind: table === "image" ? "IMAGE" : "VIDEO" },
    })) > 0
  );
}

function httpsUrl(v: string, label: string) {
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") throw new Error();
    return u.toString();
  } catch {
    throw new EditError(`${label} must be a full https:// address.`);
  }
}

const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function key(v: string) {
  if (!KEY.test(v)) throw new EditError("The key may use lower-case letters, numbers and hyphens only.");
  return v;
}

const L_FAQS: Field[] = [
  { name: "q", label: "Question", type: "text", max: 300, required: true },
  { name: "a", label: "Answer", type: "textarea", max: 4000, required: true },
];
const L_BANNERS: Field[] = [
  { name: "text", label: "Message", type: "text", max: 200, required: true },
  { name: "linkLabel", label: "Link text (optional)", type: "text", max: 60 },
  {
    name: "href",
    label: "Link to (optional)",
    type: "text",
    max: 300,
    hint: "A website path such as /tours, or https://…",
  },
];
const L_NAVIGATION: Field[] = [{ name: "label", label: "Label", type: "text", max: 60, required: true }];
const L_ARTICLE_CATEGORIES: Field[] = [
  { name: "name", label: "Name", type: "text", max: 80, required: true },
  { name: "description", label: "Description (optional)", type: "textarea", max: 500 },
];
const L_TAGS: Field[] = [{ name: "name", label: "Name", type: "text", max: 60, required: true }];

/**
 * Premium Transfers collections (categories, vehicles, services). They are small lists, so each one is
 * kept as a JSON array in a company setting instead of its own table.
 */
type JsonRow = { id: string; values: Values; text: Texts; sortOrder: number };
export const TRANSFER_KEYS = {
  transferCategories: "transfers.categories",
  transferVehicles: "transfers.vehicles",
  transferServices: "transfers.services",
  transferTypes: "transfers.types",
  tourGuides: "about.guides",
} as const;
/** How a transfer travels; fixed list, translated on the website. */
export const TRANSFER_MODES = ["car", "bus", "air"] as const;
async function readRows(key: string, client: Prisma.TransactionClient = db): Promise<JsonRow[]> {
  const row = await client.companySetting.findUnique({ where: { key } });
  const arr = Array.isArray(row?.value) ? (row.value as unknown as JsonRow[]) : [];
  return arr
    .filter((r) => r && typeof r.id === "string")
    .map((r) => ({
      id: r.id,
      values: r.values ?? {},
      text: jsonTexts(r.text),
      sortOrder: Number(r.sortOrder) || 0,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
async function writeRows(tx: Prisma.TransactionClient, key: string, rows: JsonRow[]) {
  const value = rows as unknown as Prisma.InputJsonValue;
  await tx.companySetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
function jsonCollection(
  key: string,
  meta: { title: string; description: string; entity: string; summary: string },
  fields: Def["fields"],
  localized: Field[],
  options?: Def["options"],
): Def {
  return {
    ...meta,
    area: "content",
    fields,
    localized,
    options,
    list: async () =>
      (await readRows(key)).map((r) => ({
        id: r.id,
        summary: r.text.en?.[meta.summary] || "(no name yet)",
        values: {
          ...r.values,
          // Older items kept up to three single photos and one video.
          photos:
            r.values.photos ?? [r.values.image, r.values.image2, r.values.image3].filter(Boolean).join(","),
          videos: r.values.videos ?? (r.values.video || ""),
          sortOrder: String(r.sortOrder),
        },
        text: r.text,
      })),
    isPublished: async (id) =>
      (await readRows(key)).some((r) => r.id === id && r.values.status === "PUBLISHED"),
    save: async (tx, id, v, t) => {
      const rows = await readRows(key, tx);
      const { sortOrder, ...values } = v;
      const row: JsonRow = {
        id: id ?? crypto.randomUUID().replace(/-/g, "").slice(0, 24),
        values,
        text: toJsonTexts(t, localized) as Texts,
        sortOrder: sortOrder ? int(sortOrder) : rows.length + 1,
      };
      const at = rows.findIndex((r) => r.id === id);
      if (id && at < 0) throw new EditError("This item no longer exists.");
      if (at >= 0) rows[at] = row;
      else rows.push(row);
      await writeRows(tx, key, rows);
      return row.id;
    },
    remove: async (tx, id) => {
      const rows = await readRows(key, tx);
      if (!rows.some((r) => r.id === id)) throw new EditError("This item no longer exists.");
      await writeRows(
        tx,
        key,
        rows.filter((r) => r.id !== id),
      );
    },
    reorder: async (tx, ids) => {
      const rows = await readRows(key, tx);
      for (const r of rows) r.sortOrder = ids.indexOf(r.id) + 1 || rows.length + 1;
      await writeRows(tx, key, rows);
    },
  };
}
const L_NAME_DESC: Field[] = [
  { name: "name", label: "Name", type: "text", max: 120, required: true },
  { name: "description", label: "Description", type: "textarea", max: 1500 },
];
const L_VEHICLES: Field[] = [
  ...L_NAME_DESC,
  { name: "features", label: "Features (one per line)", type: "textarea", max: 1500 },
];

const DEFS = {
  faqs: {
    title: "FAQs",
    description:
      "Questions shown on the FAQ page, or on one tour or excursion. A language appears once both its question and answer are filled in.",
    area: "content",
    entity: "Faq",
    options: async () => ({
      showOn: [
        { value: "", label: "FAQ page" },
        ...(
          await db.product.findMany({
            where: { deletedAt: null },
            select: {
              id: true,
              code: true,
              translations: { where: { locale: "en" }, select: { title: true } },
            },
            orderBy: { code: "asc" },
          })
        ).map((p) => ({ value: p.id, label: `${p.code} ${p.translations[0]?.title ?? ""}`.trim() })),
      ],
    }),
    fields: (o) => [
      { name: "showOn", label: "Show on", type: "select", options: o.showOn },
      {
        name: "group",
        label: "Group (optional)",
        type: "text",
        max: 64,
        hint: "For example: Booking, Payment.",
      },
      ORDER,
      STATUS,
    ],
    localized: L_FAQS,
    list: async () =>
      (
        await db.faq.findMany({
          include: { assignments: true },
          orderBy: [{ group: "asc" }, { sortOrder: "asc" }],
        })
      ).map((f) => {
        const text = jsonTexts(f.translations);
        return {
          id: f.id,
          summary: text.en?.q || Object.values(text)[0]?.q || "(no question yet)",
          values: {
            showOn: f.assignments.find((a) => a.entityType === "product")?.entityId ?? "",
            group: f.group ?? "",
            sortOrder: String(f.sortOrder),
            status: f.status,
          },
          text,
        };
      }),
    isPublished: async (id) => (await db.faq.count({ where: { id, status: "PUBLISHED" } })) > 0,
    save: async (tx, id, v, t) => {
      if (v.showOn && !(await tx.product.count({ where: { id: v.showOn, deletedAt: null } })))
        throw new EditError("This product no longer exists.");
      const data = {
        group: orNull(v.group),
        sortOrder: int(v.sortOrder),
        status: asStatus(v.status),
        translations: toJsonTexts(t, L_FAQS),
      };
      const row = id ? await tx.faq.update({ where: { id }, data }) : await tx.faq.create({ data });
      await tx.faqAssignment.deleteMany({ where: { faqId: row.id } });
      if (v.showOn)
        await tx.faqAssignment.create({ data: { faqId: row.id, entityType: "product", entityId: v.showOn } });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.faq.delete({ where: { id } });
    },
  },
  testimonials: {
    title: "Testimonials",
    description:
      "Words from real guests, shown in the homepage Testimonials section in the language they were written in. Only publish what a guest actually said, with their permission.",
    area: "content",
    entity: "Testimonial",
    fields: () => [
      { name: "quote", label: "Quote", type: "textarea", max: 1000, required: true },
      { name: "author", label: "Guest name as shown", type: "text", max: 120, required: true },
      {
        name: "country",
        label: "Country code (optional)",
        type: "text",
        max: 2,
        hint: "Two letters, for example GB.",
      },
      {
        name: "locale",
        label: "Language of the quote",
        type: "select",
        options: locales.map((l) => ({ value: l, label: LOCALE_NAMES[l] })),
      },
      { name: "assetId", label: "Photo (optional)", type: "image" },
      ORDER,
      STATUS,
    ],
    localized: [],
    list: async () =>
      (await db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] })).map((r) => ({
        id: r.id,
        summary: `${r.author}: ${r.quote.slice(0, 80)}`,
        values: {
          quote: r.quote,
          author: r.author,
          country: r.country ?? "",
          locale: r.locale,
          assetId: r.assetId ?? "",
          sortOrder: String(r.sortOrder),
          status: r.status,
        },
        text: {},
      })),
    isPublished: async (id) => (await db.testimonial.count({ where: { id, status: "PUBLISHED" } })) > 0,
    save: async (tx, id, v) => {
      if (v.country && !/^[A-Z]{2}$/.test(v.country.toUpperCase()))
        throw new EditError("The country code has two letters.");
      const data = {
        quote: v.quote,
        author: v.author,
        country: v.country ? v.country.toUpperCase() : null,
        locale: v.locale,
        assetId: orNull(v.assetId),
        sortOrder: int(v.sortOrder),
        status: asStatus(v.status),
      };
      const row = id
        ? await tx.testimonial.update({ where: { id }, data })
        : await tx.testimonial.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.testimonial.delete({ where: { id } });
    },
  },
  reels: {
    title: "Reels & videos",
    description:
      "Upload a video and it appears in the video carousel on the home page. Visitors open it in a popup that plays with sound; closing the popup stops it.",
    area: "content",
    entity: "Reel",
    fields: () => [{ name: "videoAssetId", label: "Video", type: "video", required: true }, ORDER],
    localized: [],
    list: async () => {
      const rows = await db.reel.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
      const assets = await db.mediaAsset.findMany({
        where: { id: { in: rows.flatMap((r) => (r.videoAssetId ? [r.videoAssetId] : [])) } },
        select: { id: true, originalFilename: true },
      });
      const names = new Map(assets.map((a) => [a.id, a.originalFilename]));
      return rows.map((r) => {
        const text = jsonTexts(r.translations);
        return {
          id: r.id,
          summary: text.en?.title || (r.videoAssetId && names.get(r.videoAssetId)) || r.embedUrl || "Video",
          values: { videoAssetId: r.videoAssetId ?? "", sortOrder: String(r.sortOrder) },
          text,
        };
      });
    },
    isPublished: async (id) => (await db.reel.count({ where: { id, status: "PUBLISHED" } })) > 0,
    save: async (tx, id, v) => {
      if (!v.videoAssetId) throw new EditError("Choose a video.");
      const data = {
        videoAssetId: v.videoAssetId,
        sortOrder: int(v.sortOrder),
        status: "PUBLISHED" as const,
      };
      const row = id
        ? await tx.reel.update({ where: { id }, data })
        : await tx.reel.create({ data: { ...data, featureOn: "home", translations: {} } });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.reel.delete({ where: { id } });
    },
  },
  banners: {
    title: "Promotional banners",
    description:
      "A short message in a bar at the top of every website page, between two dates. Only one banner shows at a time: the newest one that is live today.",
    area: "marketing",
    entity: "Banner",
    fields: () => [
      { name: "startsAt", label: "First day (optional)", type: "date" },
      { name: "endsAt", label: "Last day (optional)", type: "date" },
      STATUS,
    ],
    localized: L_BANNERS,
    list: async () =>
      (await db.banner.findMany({ orderBy: { id: "desc" } })).map((b) => {
        const text = jsonTexts(b.translations);
        return {
          id: b.id,
          summary: text.en?.text || "(no message yet)",
          values: { startsAt: day(b.startsAt), endsAt: day(b.endsAt), status: b.status },
          text,
        };
      }),
    isPublished: async (id) => (await db.banner.count({ where: { id, status: "PUBLISHED" } })) > 0,
    save: async (tx, id, v, t) => {
      for (const e of Object.values(t)) if (e?.href) checkHref(e.href);
      const startsAt = date(v.startsAt);
      const endsAt = date(v.endsAt);
      if (startsAt && endsAt && endsAt < startsAt)
        throw new EditError("The last day is before the first day.");
      const data = {
        placement: "top",
        startsAt,
        endsAt,
        status: asStatus(v.status),
        translations: toJsonTexts(t, L_BANNERS),
      };
      const row = id ? await tx.banner.update({ where: { id }, data }) : await tx.banner.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.banner.delete({ where: { id } });
    },
  },
  navigation: {
    title: "Navigation menus",
    description:
      "Links in the header and footer menus. A link shows in a language once its label is filled in.",
    area: "content",
    entity: "NavigationItem",
    options: async () => ({
      menuId: (await db.navigationMenu.findMany({ orderBy: { key: "asc" } })).map((m) => ({
        value: m.id,
        label: MENU_NAMES[m.key] ?? m.key,
      })),
    }),
    fields: (o) => [
      { name: "menuId", label: "Menu", type: "select", options: o.menuId },
      {
        name: "target",
        label: "Link to",
        type: "text",
        max: 500,
        required: true,
        hint: "A website path such as /tours or /legal/terms (the language is added for you), or a full https:// address.",
      },
      ORDER,
      { name: "visible", label: "Show this link", type: "checkbox" },
    ],
    localized: L_NAVIGATION,
    list: async () =>
      (
        await db.navigationItem.findMany({
          where: { parentId: null },
          include: { menu: true },
          orderBy: [{ menu: { key: "asc" } }, { sortOrder: "asc" }],
        })
      ).map((n) => {
        const text = jsonTexts(n.translations);
        return {
          id: n.id,
          summary: `${MENU_NAMES[n.menu.key] ?? n.menu.key}: ${text.en?.label || n.target}`,
          values: {
            menuId: n.menuId,
            target: n.target,
            sortOrder: String(n.sortOrder),
            visible: String(n.visible),
          },
          text,
        };
      }),
    isPublished: async () => false,
    save: async (tx, id, v, t) => {
      const target = checkHref(v.target);
      const data = {
        menuId: v.menuId,
        linkType: target.startsWith("/") ? "route" : "url",
        target,
        sortOrder: int(v.sortOrder),
        visible: v.visible === "true",
        translations: toJsonTexts(t, L_NAVIGATION),
      };
      if (!(await tx.navigationMenu.count({ where: { id: v.menuId } })))
        throw new EditError("Choose a menu.");
      const row = id
        ? await tx.navigationItem.update({ where: { id }, data })
        : await tx.navigationItem.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.navigationItem.delete({ where: { id } });
    },
  },
  "article-categories": {
    title: "Travel guide categories",
    description:
      "Themes that group travel guide articles. A category shows in a language once its name is filled in.",
    area: "content",
    entity: "ArticleCategory",
    fields: () => [
      {
        name: "key",
        label: "Key",
        type: "text",
        max: 64,
        required: true,
        hint: "Lower-case letters and hyphens, for example nile-cruises.",
      },
      { name: "heroAssetId", label: "Photo (optional)", type: "image" },
      ORDER,
    ],
    localized: L_ARTICLE_CATEGORIES,
    list: async () =>
      (await db.articleCategory.findMany({ orderBy: { sortOrder: "asc" } })).map((c) => {
        const text = jsonTexts(c.translations);
        return {
          id: c.id,
          summary: text.en?.name || c.key,
          values: { key: c.key, heroAssetId: c.heroAssetId ?? "", sortOrder: String(c.sortOrder) },
          text,
        };
      }),
    isPublished: async () => false,
    save: async (tx, id, v, t) => {
      const data = {
        key: key(v.key),
        heroAssetId: orNull(v.heroAssetId),
        sortOrder: int(v.sortOrder),
        translations: toJsonTexts(t, L_ARTICLE_CATEGORIES),
      };
      if (
        await tx.articleCategory.findFirst({ where: { key: data.key, ...(id ? { id: { not: id } } : {}) } })
      )
        throw new EditError("Another category already uses this key.");
      const row = id
        ? await tx.articleCategory.update({ where: { id }, data })
        : await tx.articleCategory.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      if (await tx.article.count({ where: { categoryId: id } }))
        throw new EditError("Articles use this category. Move them to another category first.");
      await tx.articleCategory.delete({ where: { id } });
    },
  },
  tags: {
    title: "Travel guide tags",
    description: "Labels for articles.",
    area: "content",
    entity: "Tag",
    fields: () => [{ name: "key", label: "Key", type: "text", max: 64, required: true }],
    localized: L_TAGS,
    list: async () =>
      (await db.tag.findMany({ orderBy: { key: "asc" } })).map((g) => {
        const text = jsonTexts(g.translations);
        return { id: g.id, summary: text.en?.name || g.key, values: { key: g.key }, text };
      }),
    isPublished: async () => false,
    save: async (tx, id, v, t) => {
      const data = { key: key(v.key), translations: toJsonTexts(t, L_TAGS) };
      if (await tx.tag.findFirst({ where: { key: data.key, ...(id ? { id: { not: id } } : {}) } }))
        throw new EditError("Another tag already uses this key.");
      const row = id ? await tx.tag.update({ where: { id }, data }) : await tx.tag.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.tag.delete({ where: { id } });
    },
  },
  authors: {
    title: "Authors",
    description: "Writers shown on travel guide articles.",
    area: "content",
    entity: "Author",
    fields: () => [
      { name: "name", label: "Name", type: "text", max: 120, required: true },
      { name: "avatarAssetId", label: "Photo (optional)", type: "image" },
    ],
    localized: [{ name: "bio", label: "Short biography", type: "textarea", max: 600, required: true }],
    list: async () =>
      (await db.author.findMany({ orderBy: { name: "asc" } })).map((a) => {
        const raw = (a.bio ?? {}) as Record<string, unknown>;
        const text: Texts = {};
        for (const l of locales) if (typeof raw[l] === "string") text[l] = { bio: raw[l] as string };
        return {
          id: a.id,
          summary: a.name,
          values: { name: a.name, avatarAssetId: a.avatarAssetId ?? "" },
          text,
        };
      }),
    isPublished: async () => false,
    save: async (tx, id, v, t) => {
      const bio = Object.fromEntries(locales.flatMap((l) => (t[l]?.bio ? [[l, t[l]!.bio]] : [])));
      const data = { name: v.name, avatarAssetId: orNull(v.avatarAssetId), bio };
      const row = id ? await tx.author.update({ where: { id }, data }) : await tx.author.create({ data });
      return row.id;
    },
    remove: async (tx, id) => {
      await tx.author.delete({ where: { id } });
    },
  },
  transferCategories: jsonCollection(
    TRANSFER_KEYS.transferCategories,
    {
      title: "Transfer categories",
      description: "Groups of vehicles on the Premium Transfers page, such as Sedans, Vans or Buses.",
      entity: "TransferCategory",
      summary: "name",
    },
    () => [
      {
        name: "photos",
        label: "Photos",
        type: "gallery",
        hint: "Add as many photos as you like; the first one is the cover.",
      },
      { name: "videos", label: "Videos (up to 10)", type: "videos" },
      ORDER,
      STATUS,
    ],
    L_NAME_DESC,
  ),
  transferVehicles: jsonCollection(
    TRANSFER_KEYS.transferVehicles,
    {
      title: "Transfer vehicles",
      description:
        "The vehicles shown on the Premium Transfers page, with photos, a video and their specifications.",
      entity: "TransferVehicle",
      summary: "name",
    },
    (o) => [
      { name: "category", label: "Category", type: "select", required: true, options: o.category ?? [] },
      {
        name: "photos",
        label: "Photos",
        type: "gallery",
        hint: "Add as many photos as you like; the first one is the cover.",
      },
      { name: "videos", label: "Videos (up to 10)", type: "videos" },
      { name: "passengers", label: "Passengers", type: "number" },
      { name: "luggage", label: "Suitcases", type: "number" },
      ORDER,
      STATUS,
    ],
    L_VEHICLES,
    async () => ({
      category: (await readRows(TRANSFER_KEYS.transferCategories)).map((r) => ({
        value: r.id,
        label: r.text.en?.name || r.id,
      })),
    }),
  ),
  tourGuides: jsonCollection(
    TRANSFER_KEYS.tourGuides,
    {
      title: "Tour guides",
      description:
        "Guide profiles shown on the About Us page: photo, languages, years of experience and a short biography.",
      entity: "TourGuide",
      summary: "name",
    },
    () => [
      { name: "photo", label: "Photo", type: "image", hint: "A clear portrait, ideally square." },
      {
        name: "languages",
        label: "Languages spoken",
        type: "text",
        max: 200,
        hint: "For example: English, Arabic, German",
      },
      { name: "years", label: "Years of experience", type: "number" },
      ORDER,
      STATUS,
    ],
    [
      { name: "name", label: "Name", type: "text", max: 120, required: true },
      { name: "role", label: "Title", type: "text", max: 120, hint: "For example: Licensed Egyptologist" },
      { name: "description", label: "Biography", type: "textarea", max: 1500 },
    ],
  ),
  transferTypes: jsonCollection(
    TRANSFER_KEYS.transferTypes,
    {
      title: "Transfer types",
      description:
        "The kinds of transfer on the Premium Transfers page, such as Airport to hotel or City to city. Each type gets its own page with photos, a video, its transfers and a request form.",
      entity: "TransferType",
      summary: "name",
    },
    () => [
      {
        name: "photos",
        label: "Photos",
        type: "gallery",
        hint: "Add as many photos as you like; the first one is the cover.",
      },
      { name: "videos", label: "Videos (up to 10)", type: "videos" },
      ORDER,
      STATUS,
    ],
    L_NAME_DESC,
  ),
  transferServices: jsonCollection(
    TRANSFER_KEYS.transferServices,
    {
      title: "Transfers",
      description:
        "Individual transfers, such as Hurghada Airport to Luxor by premium car. Choose the transfer type they belong to and how they travel (car, bus or air).",
      entity: "TransferService",
      summary: "name",
    },
    (o) => [
      { name: "type", label: "Transfer type", type: "select", options: o.type ?? [] },
      {
        name: "mode",
        label: "Travel by",
        type: "select",
        options: [
          { value: "car", label: "Premium car" },
          { value: "bus", label: "Bus" },
          { value: "air", label: "Air" },
        ],
      },
      {
        name: "photos",
        label: "Photos",
        type: "gallery",
        hint: "Add as many photos as you like; the first one is the cover.",
      },
      { name: "videos", label: "Videos (up to 10)", type: "videos" },
      ORDER,
      STATUS,
    ],
    L_NAME_DESC,
    async () => ({
      type: (await readRows(TRANSFER_KEYS.transferTypes)).map((r) => ({
        value: r.id,
        label: r.text.en?.name || r.id,
      })),
    }),
  ),
} satisfies Record<string, Def>;

export type CollectionName = keyof typeof DEFS;
export const COLLECTION_NAMES = Object.keys(DEFS) as CollectionName[];

const MENU_NAMES: Record<string, string> = {
  header: "Header",
  footer_explore: "Footer: Explore",
  footer_company: "Footer: Company",
  footer_support: "Footer: Support",
  footer_legal: "Footer: Legal",
};

/** Internal path (`/tours`) or https address; anything else (javascript:, //host) is refused. */
export function checkHref(v: string): string {
  const s = v.trim();
  if (/^\/(?!\/)[\w\-./?=&%#]*$/.test(s)) return s;
  return httpsUrl(s, "The link")!;
}

const def = (name: string): Def => {
  if (!(name in DEFS)) throw new EditError("Unknown content type.");
  return DEFS[name as CollectionName] as Def;
};
const perm = (d: Def, action: "view" | "edit" | "publish") => `${d.area}:${action}` as Permission;

export async function getCollection(actor: StaffActor, name: string): Promise<CollectionView> {
  const d = def(name);
  authorize(actor, perm(d, "view"));
  const options = d.options ? await d.options() : {};
  return {
    name: name as CollectionName,
    title: d.title,
    description: d.description,
    canEdit: hasPermission(actor.permissions, perm(d, "edit")),
    canPublish: hasPermission(actor.permissions, perm(d, "publish")),
    fields: d.fields(options),
    localized: d.localized,
    items: await d.list(),
  };
}

const payloadSchema = z.object({
  values: z.record(z.string(), z.string().max(20000)),
  text: z.partialRecord(z.enum(locales), z.record(z.string(), z.string().max(20000))).default({}),
});

export async function saveCollectionItem(actor: StaffActor, name: string, id: string | null, raw: unknown) {
  const d = def(name);
  authorize(actor, perm(d, "edit"));
  const input = payloadSchema.parse(raw);
  const options = d.options ? await d.options() : {};
  const fields = d.fields(options);
  const values: Values = {};
  for (const f of fields) {
    let v = (input.values[f.name] ?? "").trim();
    if (f.type === "select" && !v && !f.required && f.options?.length) v = f.options[0].value;
    if (f.max && v.length > f.max) throw new EditError(`${f.label}: at most ${f.max} characters.`);
    if (f.required && !v) throw new EditError(`Fill in ${f.label.toLowerCase()}.`);
    if (f.type === "number" && v && !/^\d{1,5}$/.test(v))
      throw new EditError(`${f.label} must be a whole number.`);
    if (f.type === "date" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v))
      throw new EditError(`${f.label} is not a date.`);
    if (f.type === "select" && f.options && !f.options.some((o) => o.value === v))
      throw new EditError(`Choose ${f.label.toLowerCase()}.`);
    if ((f.type === "image" || f.type === "video") && v && !(await exists(f.type, v)))
      throw new EditError(`${f.label}: this file no longer exists.`);
    if (f.type === "gallery" || f.type === "videos") {
      const ids = [
        ...new Set(
          v
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ];
      const limit = f.type === "videos" ? 10 : 200;
      if (ids.length > limit) throw new EditError(`${f.label}: at most ${limit} files.`);
      for (const x of ids)
        if (!(await exists(f.type === "gallery" ? "image" : "video", x)))
          throw new EditError(`${f.label}: a file no longer exists.`);
      v = ids.join(",");
    }
    values[f.name] = f.type === "checkbox" ? String(v === "true") : v;
  }
  const text: Texts = {};
  for (const l of locales) {
    const e = input.text[l];
    if (!e) continue;
    text[l] = {};
    for (const f of d.localized) {
      const v = (e[f.name] ?? "").trim();
      if (f.max && v.length > f.max)
        throw new EditError(`${f.label} (${LOCALE_NAMES[l]}): at most ${f.max} characters.`);
      text[l]![f.name] = v;
    }
  }
  if (values.status === "PUBLISHED" || (id && (await d.isPublished(id))))
    authorize(actor, perm(d, "publish"));
  const media = Object.fromEntries(
    fields.flatMap((f): [string, string | null][] => {
      if (f.type === "image" || f.type === "video") return [[f.name, values[f.name] || null]];
      if (f.type !== "gallery" && f.type !== "videos") return [];
      // One usage row per file, so files in use cannot be trashed (old rows are cleared below).
      return (values[f.name] ?? "")
        .split(",")
        .filter(Boolean)
        .map((x, i): [string, string] => [`${f.name}_${i}`, x]);
    }),
  );
  return db
    .$transaction(async (tx) => {
      const savedId = await d.save(tx, id, values, text);
      for (const f of fields.filter((x) => x.type === "gallery" || x.type === "videos"))
        await tx.mediaUsage.deleteMany({
          where: { entityType: d.entity, entityId: savedId, field: { startsWith: `${f.name}_` } },
        });
      if (Object.keys(media).length) await setMediaUsage(tx, d.entity, savedId, media);
      await audit(
        {
          actorId: actor.userId,
          action: `${d.entity.toLowerCase()}.${id ? "update" : "create"}`,
          entityType: d.entity,
          entityId: savedId,
          after: values.status ? { status: values.status } : undefined,
          ipAddress: actor.ipAddress,
        },
        tx,
      );
      return savedId;
    })
    .catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")
        throw new EditError("This item no longer exists.");
      throw e;
    });
}

export async function deleteCollectionItem(actor: StaffActor, name: string, id: string) {
  const d = def(name);
  authorize(actor, perm(d, "edit"));
  if (await d.isPublished(id)) authorize(actor, perm(d, "publish"));
  await db
    .$transaction(async (tx) => {
      await d.remove(tx, id);
      await clearMediaUsage(tx, d.entity, id);
      await audit(
        {
          actorId: actor.userId,
          action: `${d.entity.toLowerCase()}.delete`,
          entityType: d.entity,
          entityId: id,
          ipAddress: actor.ipAddress,
        },
        tx,
      );
    })
    .catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")
        throw new EditError("This item no longer exists.");
      throw e;
    });
}

/**
 * Moves an item one place earlier or later among items of the same group (FAQ group, menu), then
 * renumbers that group 1..n. Only for collections with an order field.
 */
export async function moveCollectionItem(
  actor: StaffActor,
  name: string,
  id: string,
  direction: "up" | "down",
) {
  const d = def(name);
  authorize(actor, perm(d, "edit"));
  const options = d.options ? await d.options() : {};
  if (!d.fields(options).some((f) => f.name === "sortOrder")) throw new EditError("This list has no order.");
  const items = await d.list();
  const me = items.find((i) => i.id === id);
  if (!me) throw new EditError("This item no longer exists.");
  const groupKey = (i: (typeof items)[number]) => i.values.group ?? i.values.menuId ?? "";
  const group = items.filter((i) => groupKey(i) === groupKey(me));
  const at = group.indexOf(me);
  const to = direction === "up" ? at - 1 : at + 1;
  if (to < 0 || to >= group.length) return;
  [group[at], group[to]] = [group[to]!, group[at]!];
  const model = d.entity.charAt(0).toLowerCase() + d.entity.slice(1);
  await db.$transaction(async (tx) => {
    if (d.reorder)
      await d.reorder(
        tx,
        group.map((i) => i.id),
      );
    else {
      const delegate = (tx as unknown as Record<string, { update: (a: object) => Promise<unknown> }>)[model]!;
      for (const [n, it] of group.entries())
        await delegate.update({ where: { id: it.id }, data: { sortOrder: n + 1 } });
    }
    await audit(
      {
        actorId: actor.userId,
        action: `${d.entity.toLowerCase()}.reorder`,
        entityType: d.entity,
        entityId: id,
        after: { direction },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

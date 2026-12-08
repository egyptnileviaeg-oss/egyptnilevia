import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { toCsv } from "@/server/modules/booking/staff-edit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Translation export and import (Languages & translations). Every English text of tours, excursions and
 * itinerary stops becomes one spreadsheet row: key, English, translation. A translator fills in the last
 * column and the file is imported again. A field is only written when every text in it is translated,
 * so a half-done file never leaves a page mixing languages.
 */

const SCALARS = ["title", "summary", "meetingInfo", "seoTitle", "seoDescription"] as const;
const RICH = ["description", "included", "excluded", "importantInfo", "participantRequirements", "cancellationPolicy"] as const;
type Leaf = { path: string; text: string };

/** Text leaves of a rich-text document or a list, by JSON pointer (`/content/0/text`). */
function leaves(value: unknown, path = ""): Leaf[] {
  if (typeof value === "string") return value.trim() ? [{ path, text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${path}/${i}`));
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([k, v]) =>
      k === "text" || k === "content" || /^\d+$/.test(k) ? leaves(v, `${path}/${k}`) : [],
    );
  return [];
}
function setAt(root: unknown, path: string, text: string) {
  const parts = path.split("/").slice(1);
  let node = root as Record<string, unknown>;
  for (const p of parts.slice(0, -1)) node = node[p] as Record<string, unknown>;
  node[parts.at(-1)!] = text;
}

type Source = { key: string; field: string; en: unknown; current: unknown };

async function sources(locale: Locale) {
  const products = await db.product.findMany({
    where: { deletedAt: null },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      translations: { where: { locale: { in: ["en", locale] } } },
      itinerary: { orderBy: [{ dayNumber: "asc" }, { sortOrder: "asc" }], select: { id: true, translations: true } },
    },
  });
  const out: Source[] = [];
  for (const p of products) {
    const en = p.translations.find((t) => t.locale === "en");
    if (!en) continue;
    const tr = p.translations.find((t) => t.locale === locale);
    for (const f of [...SCALARS, ...RICH])
      out.push({ key: `product:${p.id}:${f}`, field: `${p.code} ${f}`, en: en[f], current: tr?.[f] });
    for (const [i, s] of p.itinerary.entries()) {
      const t = (s.translations ?? {}) as Record<string, Record<string, unknown> | undefined>;
      for (const f of ["title", "text"])
        out.push({ key: `stop:${s.id}:${f}`, field: `${p.code} stop ${i + 1} ${f}`, en: t.en?.[f], current: t[locale]?.[f] });
    }
  }
  return out;
}

function checkLocale(locale: string): Locale {
  if (locale === "en" || !(locales as readonly string[]).includes(locale)) throw new EditError("Choose a language to translate into.");
  return locale as Locale;
}

/** CSV with one row per English text: key, where it is, English, current translation. */
export async function exportTranslations(actor: StaffActor, rawLocale: string) {
  authorize(actor, "translation:view");
  const locale = checkLocale(rawLocale);
  const rows: unknown[][] = [];
  for (const s of await sources(locale)) {
    const cur = leaves(s.current);
    const same = JSON.stringify(leaves(s.en).map((l) => l.path)) === JSON.stringify(cur.map((l) => l.path));
    for (const l of leaves(s.en))
      rows.push([`${s.key}${l.path}`, s.field, l.text, same ? (cur.find((c) => c.path === l.path)?.text ?? "") : ""]);
  }
  return toCsv(["key", "where", "english", locale], rows);
}

/** Minimal RFC 4180 reader (quoted cells, doubled quotes, CRLF). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
/** Undo the apostrophe the export puts before cells that look like formulas. */
const unguard = (s: string) => (/^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s);

export async function importTranslations(actor: StaffActor, rawLocale: string, csv: string) {
  authorize(actor, "translation:edit");
  const locale = checkLocale(rawLocale);
  const rows = parseCsv(csv.replace(/^﻿/, ""));
  const head = rows.shift()?.map((h) => h.trim());
  const col = head?.indexOf(locale) ?? -1;
  if (!head || head[0] !== "key" || col < 0)
    throw new EditError(`This is not a translation file for this language. Export one first; its last column must be "${locale}".`);
  const given = new Map<string, string>();
  for (const r of rows) if (r[0] && r[col]?.trim()) given.set(r[0], unguard(r[col]!).trim());

  const productData = new Map<string, Record<string, unknown>>();
  const stopData = new Map<string, Record<string, string>>();
  let incomplete = 0;
  for (const s of await sources(locale)) {
    const ls = leaves(s.en);
    if (!ls.length) continue;
    const texts = ls.map((l) => given.get(`${s.key}${l.path}`));
    if (texts.every((t) => !t)) continue;
    if (texts.some((t) => !t)) {
      incomplete++;
      continue;
    }
    let value: unknown;
    if (typeof s.en === "string") value = texts[0];
    else {
      value = structuredClone(s.en);
      ls.forEach((l, i) => setAt(value, l.path, texts[i]!));
    }
    if (JSON.stringify(value) === JSON.stringify(s.current)) continue;
    const [kind, id, field] = s.key.split(":") as [string, string, string];
    const map = kind === "product" ? productData : stopData;
    map.set(id, { ...(map.get(id) ?? {}), [field]: value } as never);
  }

  let missingRows = 0;
  await db.$transaction(
    async (tx) => {
      for (const [productId, data] of productData) {
        const r = await tx.productTranslation.updateMany({ where: { productId, locale }, data: data as Prisma.ProductTranslationUpdateManyMutationInput });
        if (!r.count) missingRows++;
      }
      for (const [id, data] of stopData) {
        const stop = await tx.itineraryStop.findUnique({ where: { id }, select: { translations: true } });
        if (!stop) continue;
        const all = (stop.translations ?? {}) as Record<string, Record<string, unknown>>;
        const next = { ...(all[locale] ?? {}), ...data };
        all[locale] = { ...next, status: next.title ? "PUBLISHED" : "DRAFT" };
        await tx.itineraryStop.update({ where: { id }, data: { translations: all as Prisma.InputJsonValue } });
      }
      await audit(
        {
          actorId: actor.userId,
          action: "translation.import",
          entityType: "Translation",
          entityId: locale,
          after: { products: productData.size, stops: stopData.size },
          ipAddress: actor.ipAddress,
        },
        tx,
      );
    },
    { timeout: 60_000 },
  );
  return { products: productData.size - missingRows, stops: stopData.size, incomplete, missingRows };
}

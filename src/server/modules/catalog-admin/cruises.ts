import "server-only";
import { z } from "zod";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/** Nile cruise extras live in the company setting `cruises.details`, keyed by product code (read by the cruise pages). */
export const CRUISES_KEY = "cruises.details";
export const CRUISE_CATEGORIES = ["standard", "deluxe", "ultraDeluxe", "luxury"] as const;
export const CRUISE_TEXTS = ["schedule", "route", "pickup", "hotel"] as const;

type Row = {
  tourType?: "private" | "smallGroup";
  prices?: Record<string, { summer?: number[]; winter?: number[] }>;
  ships?: string[];
  text?: Record<string, Record<string, string>>;
};

async function readAll(): Promise<Record<string, Row>> {
  const row = await db.companySetting.findUnique({ where: { key: CRUISES_KEY } });
  const v = row?.value;
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, Row>) : {};
}

/** Every product in the Nile cruises category, with its cruise extras. */
export async function listCruises(actor: StaffActor) {
  authorize(actor, "product:view");
  const [products, all] = await Promise.all([
    db.product.findMany({
      where: { deletedAt: null, categories: { some: { category: { key: "nile-cruises" } } } },
      select: {
        id: true,
        code: true,
        status: true,
        durationDays: true,
        translations: { where: { locale: "en" }, select: { title: true, slug: true } },
        primaryDestination: { select: { translations: { where: { locale: "en" }, select: { name: true } } } },
      },
      orderBy: { code: "asc" },
    }),
    readAll(),
  ]);
  return products.map((p) => {
    const d = all[p.code] ?? {};
    const nums = Object.values(d.prices ?? {})
      .flatMap((x) => [...(x.summer ?? []), ...(x.winter ?? [])])
      .filter((n) => n > 0);
    return {
      id: p.id,
      code: p.code,
      status: p.status,
      days: p.durationDays,
      title: p.translations[0]?.title ?? p.code,
      slug: p.translations[0]?.slug ?? null,
      city: p.primaryDestination?.translations[0]?.name ?? "",
      tourType: d.tourType ?? null,
      ships: d.ships ?? [],
      fromPrice: nums.length ? Math.min(...nums) : null,
      languages: Object.keys(d.text ?? {}),
    };
  });
}

export type CruiseEdit = {
  id: string;
  code: string;
  title: string;
  tourType: "" | "private" | "smallGroup";
  ships: string;
  prices: Record<string, { summer: (number | null)[]; winter: (number | null)[] }>;
  text: Record<string, Record<string, string>>;
};

export async function getCruiseForEdit(actor: StaffActor, code: string): Promise<CruiseEdit | null> {
  authorize(actor, "product:view");
  const p = await db.product.findFirst({
    where: { code, deletedAt: null },
    select: { id: true, code: true, translations: { where: { locale: "en" }, select: { title: true } } },
  });
  if (!p) return null;
  const d = (await readAll())[code] ?? {};
  const three = (a?: number[]) => [0, 1, 2].map((i) => (a?.[i] && a[i] > 0 ? a[i] : null));
  return {
    id: p.id,
    code: p.code,
    title: p.translations[0]?.title ?? p.code,
    tourType: d.tourType ?? "",
    ships: (d.ships ?? []).join("\n"),
    prices: Object.fromEntries(
      CRUISE_CATEGORIES.map((c) => [
        c,
        { summer: three(d.prices?.[c]?.summer), winter: three(d.prices?.[c]?.winter) },
      ]),
    ),
    text: Object.fromEntries(
      locales.map((l) => [l, Object.fromEntries(CRUISE_TEXTS.map((k) => [k, d.text?.[l]?.[k] ?? ""]))]),
    ),
  };
}

const price = z.union([z.literal(""), z.null(), z.coerce.number().min(0).max(100000)]);
const schema = z.object({
  tourType: z.enum(["", "private", "smallGroup"]),
  ships: z.string().max(2000),
  prices: z.record(
    z.enum(CRUISE_CATEGORIES),
    z.object({ summer: z.array(price).length(3), winter: z.array(price).length(3) }),
  ),
  text: z.record(z.string(), z.record(z.enum(CRUISE_TEXTS), z.string().max(4000))),
});

/** Saves one cruise's extras; other cruises in the setting are kept as they are. */
export async function saveCruise(actor: StaffActor, code: string, raw: unknown) {
  authorize(actor, "product:edit");
  const input = schema.parse(raw);
  if (!(await db.product.count({ where: { code, deletedAt: null } })))
    throw new EditError("This cruise no longer exists.");
  const all = await readAll();
  const nums = (a: (number | "" | null)[]) => a.map((n) => (typeof n === "number" ? n : 0));
  const prices: Row["prices"] = {};
  for (const c of CRUISE_CATEGORIES) {
    const p = input.prices[c];
    if (p && [...p.summer, ...p.winter].some((n) => typeof n === "number" && n > 0))
      prices[c] = { summer: nums(p.summer), winter: nums(p.winter) };
  }
  const text: Row["text"] = {};
  for (const l of locales) {
    const t = input.text[l as Locale];
    if (!t) continue;
    const kept = Object.fromEntries(
      Object.entries(t)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => [k, v.trim()]),
    );
    if (Object.keys(kept).length) text[l] = kept;
  }
  const next: Row = {
    ...all[code],
    tourType: input.tourType || undefined,
    ships: input.ships
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    prices,
    text,
  };
  if (!next.tourType) delete next.tourType;
  const value = { ...all, [code]: next };
  await db.companySetting.upsert({
    where: { key: CRUISES_KEY },
    create: { key: CRUISES_KEY, value, updatedById: actor.userId },
    update: { value, updatedById: actor.userId },
  });
  await audit({
    actorId: actor.userId,
    action: "cruise.details",
    entityType: "CompanySetting",
    entityId: `${CRUISES_KEY}:${code}`,
    ipAddress: actor.ipAddress,
  });
}

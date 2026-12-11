import "server-only";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { travellerPaymentMethods } from "@/server/modules/payments/public-methods";
import { earliestRequestDate } from "./availability";
import { usesDepartures } from "./departures";
import type { PricingModel } from "./pricing";

/** What the booking page needs to know about a product, in the visitor's language. */

type Localized = Record<
  string,
  { name?: string; label?: string; description?: string; instructions?: string } | undefined
>;

/** The visitor's language first, then English. Staff enter extras and payment wording per language. */
export function localizedField(
  value: unknown,
  locale: Locale,
  field: "name" | "label" | "description" | "instructions",
) {
  const v = (value ?? {}) as Localized;
  const text = v[locale]?.[field] ?? v.en?.[field];
  return typeof text === "string" && text.trim() ? text.trim() : null;
}

export type BookingProduct = NonNullable<Awaited<ReturnType<typeof readBookingProduct>>>;

export async function readBookingProduct(locale: Locale, slug: string, now = new Date()) {
  const t = await db.productTranslation.findUnique({
    where: { locale_slug: { locale, slug } },
    include: {
      product: {
        include: {
          translations: { where: { status: "PUBLISHED" }, select: { locale: true, slug: true } },
          priceTiers: {
            select: {
              id: true,
              paxType: true,
              minGroupSize: true,
              maxGroupSize: true,
              amount: true,
              validFrom: true,
              validTo: true,
            },
          },
          options: { where: { active: true }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!t || t.status !== "PUBLISHED") return null;
  const p = t.product;
  if (p.status !== "PUBLISHED" || p.deletedAt) return null;
  const [departures, pickupPoints, methods] = await Promise.all([
    usesDepartures(p.id, now),
    db.pickupPoint.findMany({
      where: { OR: [{ productId: p.id }, { productId: null, destinationId: p.primaryDestinationId }] },
      orderBy: { name: "asc" },
    }),
    travellerPaymentMethods(),
  ]);
  const hasPrice = p.priceTiers.length > 0;
  return {
    id: p.id,
    code: p.code,
    type: p.type,
    title: t.title,
    slug: t.slug,
    slugs: Object.fromEntries(p.translations.map((x) => [x.locale, x.slug])) as Partial<
      Record<Locale, string>
    >,
    bookingMode: p.bookingMode,
    pricingModel: p.pricingModel as PricingModel,
    minParticipants: p.minParticipants,
    maxParticipants: p.maxParticipants,
    minAge: p.minAge,
    childAgeMin: p.childAgeMin,
    childAgeMax: p.childAgeMax,
    cutoffHours: p.cutoffHours,
    currency: p.baseCurrency,
    durationDays: p.durationDays,
    durationMinutes: p.durationMinutes,
    usesDepartures: departures,
    earliestDate: earliestRequestDate(p.cutoffHours, now),
    /** Every priced product books online (D-068); without departures the traveller picks a date. */
    bookable: hasPrice,
    /** All-year group price bands per person (D-068), smallest group first. */
    groupBands: p.priceTiers
      .filter(
        (x) =>
          (x.minGroupSize != null || x.maxGroupSize != null) &&
          !x.validFrom &&
          !x.validTo &&
          x.paxType !== "CHILD" &&
          x.paxType !== "INFANT",
      )
      .sort((a, b) => (a.minGroupSize ?? 1) - (b.minGroupSize ?? 1))
      .map((x) => ({ min: x.minGroupSize ?? 1, max: x.maxGroupSize, amount: x.amount.toString() })),
    options: p.options.flatMap((o) => {
      const name = localizedField(o.translations, locale, "name");
      return name
        ? [
            {
              id: o.id,
              name,
              description: localizedField(o.translations, locale, "description"),
              pricingModel: o.pricingModel as PricingModel,
              amount: o.amount.toString(),
              required: o.required,
              maxQuantity: o.maxQuantity,
            },
          ]
        : [];
    }),
    pickupPoints: pickupPoints.map((pp) => ({
      id: pp.id,
      name: pp.name,
      type: pp.type,
      fee: pp.extraFee && Number(pp.extraFee) > 0 ? pp.extraFee.toString() : null,
    })),
    paymentMethods: methods.flatMap((m) => {
      const label =
        localizedField(m.translations, locale, "label") ?? (m.code === "PAYPAL" ? "PayPal" : null);
      return label
        ? [{ code: m.code, label, instructions: localizedField(m.translations, locale, "instructions") }]
        : [];
    }),
  };
}

/** Prefill for signed-in customers. */
export async function readCustomerContact(userId: string) {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, kind: true, customer: { select: { phone: true, country: true } } },
  });
  if (!u || u.kind !== "CUSTOMER") return null;
  return { name: u.name, email: u.email, phone: u.customer?.phone ?? "", country: u.customer?.country ?? "" };
}

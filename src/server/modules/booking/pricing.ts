import { Decimal } from "@prisma/client/runtime/index-browser";

/**
 * Booking price calculation. Pure: the caller loads the product's tiers, options, fees and coupon and
 * passes them in, so the same code prices the review step and the booking itself, and is unit tested.
 * Amounts are decimal strings and Decimal internally; nothing here uses floating-point money.
 */

export type PaxType = "ADULT" | "CHILD" | "INFANT";
export type PricingModel = "PER_PERSON" | "PER_GROUP" | "PRIVATE_FLAT";
export type Pax = Record<PaxType, number>;

export type PricingTier = {
  id: string;
  label: string | null;
  validFrom: string | null; // "YYYY-MM-DD"
  validTo: string | null;
  paxType: PaxType | null;
  minGroupSize: number | null;
  maxGroupSize: number | null;
  amount: string;
  priority: number;
};

export type PricingOption = {
  id: string;
  name: string;
  pricingModel: PricingModel;
  amount: string;
  required: boolean;
  maxQuantity: number | null;
  active: boolean;
};

export type PricingTax = {
  id: string;
  name: string;
  kind: "PERCENTAGE" | "FIXED";
  value: string;
  inclusive: boolean;
};

export type PricingCoupon = {
  id: string;
  code: string;
  type: "PERCENTAGE" | "FIXED";
  value: string;
  currency: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  usedCount: number;
  maxUsesPerCustomer: number | null;
  customerUses: number;
  minBookingAmount: string | null;
  productIds: string[] | null;
  customerEmails: string[] | null;
  active: boolean;
};

export type PricingProduct = {
  id: string;
  pricingModel: PricingModel;
  currency: string;
  minParticipants: number;
  maxParticipants: number | null;
  depositType: "PERCENTAGE" | "FIXED" | null;
  depositValue: string | null;
};

export type QuoteInput = {
  product: PricingProduct;
  tiers: PricingTier[];
  options: PricingOption[];
  taxes: PricingTax[];
  date: string;
  pax: Pax;
  optionQuantities: Record<string, number>;
  pickup?: { label: string; fee: string | null } | null;
  coupon?: PricingCoupon | null;
  email?: string | null;
  now?: Date;
};

export type QuoteLine = {
  kind: "PAX" | "GROUP" | "OPTION" | "FEE" | "DISCOUNT" | "TAX" | "TAX_INCL";
  label: string;
  paxType: PaxType | null;
  quantity: number;
  unitAmount: string;
  lineTotal: string;
  refId: string | null;
};

export type CouponProblem = "notFound" | "notActive" | "minAmount" | "notApplicable" | "usedUp";

export type Quote = {
  currency: string;
  lines: QuoteLine[];
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  total: string;
  depositDue: string | null;
  travellers: number;
  couponId: string | null;
  couponProblem: CouponProblem | null;
};

export type QuoteError = "noAdult" | "tooFew" | "tooMany" | "noPrice" | "badOption";

export const MAX_TRAVELLERS = 50;

const money = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
const fixed = (d: Decimal) => money(d).toFixed(2);

/** Number of travellers, infants included: every traveller takes a place (D-040). */
export function travellerCount(pax: Pax): number {
  return pax.ADULT + pax.CHILD + pax.INFANT;
}

function inWindow(t: PricingTier, date: string) {
  return (!t.validFrom || t.validFrom <= date) && (!t.validTo || t.validTo >= date);
}

function inBand(t: PricingTier, size: number) {
  return (
    (t.minGroupSize == null || size >= t.minGroupSize) && (t.maxGroupSize == null || size <= t.maxGroupSize)
  );
}

/** A group price band (D-068): a tier limited to a range of group sizes. */
export const isBand = (t: Pick<PricingTier, "minGroupSize" | "maxGroupSize">) =>
  t.minGroupSize != null || t.maxGroupSize != null;

/**
 * The tier that applies: valid on the date, matching the group size, for the traveller type (or for all
 * types). Ties go to higher priority, then a type-specific tier, then a dated (seasonal) tier, then the
 * lower amount, so an unrelated general tier never overrides a seasonal one.
 */
export function pickTier(
  tiers: PricingTier[],
  date: string,
  size: number,
  paxType: PaxType | null,
): PricingTier | null {
  const candidates = tiers.filter(
    (t) => inWindow(t, date) && inBand(t, size) && (t.paxType === null || t.paxType === paxType),
  );
  candidates.sort(
    (a, b) =>
      b.priority - a.priority ||
      Number(isBand(b)) - Number(isBand(a)) ||
      Number(b.paxType !== null) - Number(a.paxType !== null) ||
      Number(b.validFrom !== null || b.validTo !== null) -
        Number(a.validFrom !== null || a.validTo !== null) ||
      new Decimal(a.amount).comparedTo(new Decimal(b.amount)),
  );
  return candidates[0] ?? null;
}

function couponProblem(
  c: PricingCoupon,
  input: QuoteInput,
  subtotal: Decimal,
  now: Date,
): CouponProblem | null {
  if (!c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) return "notActive";
  if (c.currency && c.type === "FIXED" && c.currency !== input.product.currency) return "notApplicable";
  if (c.productIds?.length && !c.productIds.includes(input.product.id)) return "notApplicable";
  if (
    c.customerEmails?.length &&
    !(input.email && c.customerEmails.map((e) => e.toLowerCase()).includes(input.email))
  )
    return "notApplicable";
  if (c.maxUses != null && c.usedCount >= c.maxUses) return "usedUp";
  if (c.maxUsesPerCustomer != null && c.customerUses >= c.maxUsesPerCustomer) return "usedUp";
  if (c.minBookingAmount && subtotal.lessThan(new Decimal(c.minBookingAmount))) return "minAmount";
  return null;
}

export function computeQuote(
  input: QuoteInput,
): { ok: true; quote: Quote } | { ok: false; error: QuoteError } {
  const { product, pax, date } = input;
  const now = input.now ?? new Date();
  const travellers = travellerCount(pax);
  if (pax.ADULT < 1) return { ok: false, error: "noAdult" };
  if (travellers < Math.max(1, product.minParticipants)) return { ok: false, error: "tooFew" };
  if (travellers > Math.min(MAX_TRAVELLERS, product.maxParticipants ?? MAX_TRAVELLERS))
    return { ok: false, error: "tooMany" };

  const lines: QuoteLine[] = [];
  let subtotal = new Decimal(0);
  const add = (line: Omit<QuoteLine, "unitAmount" | "lineTotal">, unit: Decimal) => {
    const total = money(unit.times(line.quantity));
    lines.push({ ...line, unitAmount: fixed(unit), lineTotal: total.toFixed(2) });
    subtotal = subtotal.plus(total);
  };

  if (product.pricingModel === "PER_PERSON") {
    // Group price bands count adults and children; infants never change the band (D-068).
    const group = pax.ADULT + pax.CHILD;
    const adult = pickTier(input.tiers, date, group, "ADULT");
    if (!adult) return { ok: false, error: "noPrice" };
    add(
      { kind: "PAX", label: adult.label ?? "", paxType: "ADULT", quantity: pax.ADULT, refId: adult.id },
      new Decimal(adult.amount),
    );
    if (pax.CHILD > 0) {
      // Without a child price, children pay the adult price.
      const child = pickTier(input.tiers.filter((t) => !isBand(t)), date, group, "CHILD") ?? adult;
      add(
        { kind: "PAX", label: child.label ?? "", paxType: "CHILD", quantity: pax.CHILD, refId: child.id },
        new Decimal(child.amount),
      );
    }
    if (pax.INFANT > 0) {
      // Without an infant price, infants travel free. A general tier never applies to infants.
      const infant = pickTier(
        input.tiers.filter((t) => t.paxType === "INFANT"),
        date,
        travellers,
        "INFANT",
      );
      add(
        {
          kind: "PAX",
          label: infant?.label ?? "",
          paxType: "INFANT",
          quantity: pax.INFANT,
          refId: infant?.id ?? null,
        },
        new Decimal(infant?.amount ?? 0),
      );
    }
  } else {
    // Group and private prices are one amount for the whole party, chosen by the party size.
    const tier = pickTier(
      input.tiers.filter((t) => t.paxType === null || t.paxType === "ADULT"),
      date,
      travellers,
      "ADULT",
    );
    if (!tier) return { ok: false, error: "noPrice" };
    add(
      { kind: "GROUP", label: tier.label ?? "", paxType: null, quantity: 1, refId: tier.id },
      new Decimal(tier.amount),
    );
  }

  const payingTravellers = pax.ADULT + pax.CHILD;
  for (const o of input.options.filter((x) => x.active)) {
    const perPerson = o.pricingModel === "PER_PERSON";
    let quantity: number;
    if (o.required) {
      // Required extras are added automatically: once per paying traveller, or once per booking.
      quantity = perPerson ? payingTravellers : 1;
    } else {
      quantity = input.optionQuantities[o.id] ?? 0;
      const limit = perPerson ? Math.min(travellers, o.maxQuantity ?? travellers) : (o.maxQuantity ?? 1);
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > limit)
        return { ok: false, error: "badOption" };
    }
    if (quantity > 0)
      add({ kind: "OPTION", label: o.name, paxType: null, quantity, refId: o.id }, new Decimal(o.amount));
  }
  for (const id of Object.keys(input.optionQuantities)) {
    if ((input.optionQuantities[id] ?? 0) > 0 && !input.options.some((o) => o.id === id && o.active)) {
      return { ok: false, error: "badOption" };
    }
  }

  if (input.pickup?.fee && new Decimal(input.pickup.fee).greaterThan(0)) {
    add(
      { kind: "FEE", label: input.pickup.label, paxType: null, quantity: 1, refId: null },
      new Decimal(input.pickup.fee),
    );
  }

  let discount = new Decimal(0);
  let couponId: string | null = null;
  let problem: CouponProblem | null = null;
  if (input.coupon) {
    problem = couponProblem(input.coupon, input, subtotal, now);
    if (!problem) {
      const c = input.coupon;
      discount = money(
        c.type === "PERCENTAGE"
          ? subtotal.times(Decimal.min(new Decimal(c.value), 100)).div(100)
          : new Decimal(c.value),
      );
      discount = Decimal.min(discount, subtotal);
      couponId = c.id;
      lines.push({
        kind: "DISCOUNT",
        label: c.code,
        paxType: null,
        quantity: 1,
        unitAmount: fixed(discount.negated()),
        lineTotal: fixed(discount.negated()),
        refId: c.id,
      });
    }
  }

  const taxable = subtotal.minus(discount);
  let taxTotal = new Decimal(0);
  for (const tax of input.taxes) {
    const rate = new Decimal(tax.value);
    let amount: Decimal;
    if (tax.kind === "FIXED") amount = money(rate);
    else if (tax.inclusive)
      amount = money(taxable.minus(taxable.div(rate.div(100).plus(1)))); // share already in the price
    else amount = money(taxable.times(rate).div(100));
    if (!tax.inclusive) taxTotal = taxTotal.plus(amount);
    lines.push({
      kind: tax.inclusive ? "TAX_INCL" : "TAX",
      label: tax.name,
      paxType: null,
      quantity: 1,
      unitAmount: fixed(amount),
      lineTotal: fixed(amount),
      refId: tax.id,
    });
  }

  const total = money(taxable.plus(taxTotal));
  let depositDue: Decimal | null = null;
  if (product.depositType && product.depositValue) {
    const v = new Decimal(product.depositValue);
    depositDue = Decimal.min(
      total,
      money(product.depositType === "PERCENTAGE" ? total.times(v).div(100) : v),
    );
  }

  return {
    ok: true,
    quote: {
      currency: product.currency,
      lines,
      subtotal: fixed(subtotal),
      discountTotal: fixed(discount),
      taxTotal: fixed(taxTotal),
      total: fixed(total),
      depositDue: depositDue ? fixed(depositDue) : null,
      travellers,
      couponId,
      couponProblem: problem,
    },
  };
}

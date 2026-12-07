import { describe, expect, it } from "vitest";
import {
  earliestRequestDate,
  expandRule,
  isBookable,
  seatsLeft,
} from "@/server/modules/booking/availability";
import {
  computeQuote,
  pickTier,
  type PricingCoupon,
  type PricingProduct,
  type PricingTier,
  type QuoteInput,
} from "@/server/modules/booking/pricing";
import { newBookingReference, REFERENCE_PATTERN } from "@/server/modules/booking/reference";
import { BOOKING_STATUSES, canTransition, TRANSITIONS } from "@/server/modules/booking/status";
import { addDays, cairoDate, cairoTime, cairoToUtc, weekday } from "@/server/modules/booking/time";

const product: PricingProduct = {
  id: "p1",
  pricingModel: "PER_PERSON",
  currency: "USD",
  minParticipants: 1,
  maxParticipants: 12,
  depositType: null,
  depositValue: null,
};

let n = 0;
const tier = (amount: string, over: Partial<PricingTier> = {}): PricingTier => ({
  id: `t${++n}`,
  label: null,
  validFrom: null,
  validTo: null,
  paxType: null,
  minGroupSize: null,
  maxGroupSize: null,
  amount,
  priority: 0,
  ...over,
});

const base = (over: Partial<QuoteInput> = {}): QuoteInput => ({
  product,
  tiers: [tier("100.00", { paxType: "ADULT" }), tier("60.00", { paxType: "CHILD" })],
  options: [],
  taxes: [],
  date: "2027-03-10",
  pax: { ADULT: 2, CHILD: 1, INFANT: 0 },
  optionQuantities: {},
  now: new Date("2027-01-01T00:00:00Z"),
  ...over,
});

function quote(over: Partial<QuoteInput> = {}) {
  const r = computeQuote(base(over));
  if (!r.ok) throw new Error(r.error);
  return r.quote;
}

const coupon = (over: Partial<PricingCoupon> = {}): PricingCoupon => ({
  id: "c1",
  code: "NILE10",
  type: "PERCENTAGE",
  value: "10",
  currency: null,
  startsAt: null,
  endsAt: null,
  maxUses: null,
  usedCount: 0,
  maxUsesPerCustomer: null,
  customerUses: 0,
  minBookingAmount: null,
  productIds: null,
  customerEmails: null,
  active: true,
  ...over,
});

describe("pricing", () => {
  it("prices adults and children per person", () => {
    const q = quote();
    expect(q.lines.map((l) => [l.paxType, l.quantity, l.lineTotal])).toEqual([
      ["ADULT", 2, "200.00"],
      ["CHILD", 1, "60.00"],
    ]);
    expect(q.subtotal).toBe("260.00");
    expect(q.total).toBe("260.00");
    expect(q.travellers).toBe(3);
  });

  it("charges children the adult price when there is no child price, and lets infants travel free", () => {
    const q = quote({ tiers: [tier("80.00", { paxType: "ADULT" })], pax: { ADULT: 1, CHILD: 1, INFANT: 1 } });
    expect(q.lines.map((l) => l.lineTotal)).toEqual(["80.00", "80.00", "0.00"]);
    expect(q.total).toBe("160.00");
  });

  it("uses a seasonal price inside its dates and the regular price outside", () => {
    const tiers = [tier("100.00"), tier("140.00", { validFrom: "2027-12-20", validTo: "2028-01-05" })];
    expect(quote({ tiers, date: "2027-12-24", pax: { ADULT: 1, CHILD: 0, INFANT: 0 } }).total).toBe("140.00");
    expect(quote({ tiers, date: "2027-12-19", pax: { ADULT: 1, CHILD: 0, INFANT: 0 } }).total).toBe("100.00");
  });

  it("chooses the group band that matches the party size", () => {
    const tiers = [
      tier("90.00", { paxType: "ADULT", minGroupSize: 1, maxGroupSize: 3 }),
      tier("70.00", { paxType: "ADULT", minGroupSize: 4 }),
    ];
    expect(quote({ tiers, pax: { ADULT: 3, CHILD: 0, INFANT: 0 } }).total).toBe("270.00");
    expect(quote({ tiers, pax: { ADULT: 4, CHILD: 0, INFANT: 0 } }).total).toBe("280.00");
  });

  it("prefers higher priority, then a type-specific tier", () => {
    const general = tier("50.00");
    const adult = tier("55.00", { paxType: "ADULT" });
    const promoted = tier("45.00", { priority: 5 });
    expect(pickTier([general, adult], "2027-01-01", 1, "ADULT")?.id).toBe(adult.id);
    expect(pickTier([general, adult, promoted], "2027-01-01", 1, "ADULT")?.id).toBe(promoted.id);
  });

  it("prices private and group products once for the whole party", () => {
    const q = quote({
      product: { ...product, pricingModel: "PRIVATE_FLAT" },
      tiers: [tier("300.00", { maxGroupSize: 4 }), tier("420.00", { minGroupSize: 5 })],
      pax: { ADULT: 4, CHILD: 2, INFANT: 0 },
    });
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0]).toMatchObject({ kind: "GROUP", quantity: 1, lineTotal: "420.00" });
  });

  it("adds required and chosen extras and the pickup fee", () => {
    const q = quote({
      options: [
        {
          id: "o1",
          name: "Lunch",
          pricingModel: "PER_PERSON",
          amount: "12.50",
          required: false,
          maxQuantity: null,
          active: true,
        },
        {
          id: "o2",
          name: "Park fee",
          pricingModel: "PER_PERSON",
          amount: "5.00",
          required: true,
          maxQuantity: null,
          active: true,
        },
        {
          id: "o3",
          name: "Private guide",
          pricingModel: "PRIVATE_FLAT",
          amount: "40.00",
          required: false,
          maxQuantity: 1,
          active: true,
        },
      ],
      optionQuantities: { o1: 2, o3: 1 },
      pickup: { label: "Sahl Hasheesh hotels", fee: "15.00" },
    });
    expect(q.lines.filter((l) => l.kind === "OPTION").map((l) => [l.refId, l.quantity, l.lineTotal])).toEqual(
      [
        ["o1", 2, "25.00"],
        ["o2", 3, "15.00"],
        ["o3", 1, "40.00"],
      ],
    );
    expect(q.lines.find((l) => l.kind === "FEE")?.lineTotal).toBe("15.00");
    expect(q.total).toBe("355.00");
  });

  it("refuses extras beyond their limit or unknown extras", () => {
    const options = [
      {
        id: "o1",
        name: "Lunch",
        pricingModel: "PER_PERSON" as const,
        amount: "10",
        required: false,
        maxQuantity: null,
        active: true,
      },
    ];
    expect(computeQuote(base({ options, optionQuantities: { o1: 4 } }))).toEqual({
      ok: false,
      error: "badOption",
    });
    expect(computeQuote(base({ options, optionQuantities: { nope: 1 } }))).toEqual({
      ok: false,
      error: "badOption",
    });
  });

  it("applies a percentage coupon before exclusive taxes and reports inclusive tax separately", () => {
    const q = quote({
      coupon: coupon(),
      taxes: [
        { id: "x1", name: "Service fee", kind: "PERCENTAGE", value: "5", inclusive: false },
        { id: "x2", name: "VAT", kind: "PERCENTAGE", value: "14", inclusive: true },
      ],
    });
    expect(q.discountTotal).toBe("26.00"); // 10% of 260
    expect(q.taxTotal).toBe("11.70"); // 5% of 234
    expect(q.total).toBe("245.70");
    expect(q.lines.find((l) => l.kind === "TAX_INCL")?.lineTotal).toBe("28.74"); // 234 − 234 / 1.14
  });

  it("never discounts below zero and rounds half up to cents", () => {
    expect(quote({ coupon: coupon({ type: "FIXED", value: "1000" }) }).total).toBe("0.00");
    const q = quote({ tiers: [tier("10.005")], pax: { ADULT: 1, CHILD: 0, INFANT: 0 } });
    expect(q.total).toBe("10.01");
  });

  it("explains why a coupon does not apply", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    const problem = (c: Partial<PricingCoupon>, email?: string) =>
      quote({ coupon: coupon(c), email, now }).couponProblem;
    expect(problem({ active: false })).toBe("notActive");
    expect(problem({ endsAt: new Date("2026-12-31T00:00:00Z") })).toBe("notActive");
    expect(problem({ minBookingAmount: "500" })).toBe("minAmount");
    expect(problem({ productIds: ["other"] })).toBe("notApplicable");
    expect(problem({ customerEmails: ["vip@example.com"] }, "someone@example.com")).toBe("notApplicable");
    expect(problem({ customerEmails: ["vip@example.com"] }, "vip@example.com")).toBeNull();
    expect(problem({ maxUses: 3, usedCount: 3 })).toBe("usedUp");
    expect(problem({ maxUsesPerCustomer: 1, customerUses: 1 })).toBe("usedUp");
  });

  it("checks the party size and needs an adult and a price", () => {
    expect(computeQuote(base({ pax: { ADULT: 0, CHILD: 2, INFANT: 0 } }))).toEqual({
      ok: false,
      error: "noAdult",
    });
    expect(computeQuote(base({ product: { ...product, minParticipants: 4 } }))).toEqual({
      ok: false,
      error: "tooFew",
    });
    expect(computeQuote(base({ pax: { ADULT: 13, CHILD: 0, INFANT: 0 } }))).toEqual({
      ok: false,
      error: "tooMany",
    });
    expect(computeQuote(base({ tiers: [tier("10", { validTo: "2026-01-01" })] }))).toEqual({
      ok: false,
      error: "noPrice",
    });
  });

  it("works out a deposit from the total", () => {
    expect(quote({ product: { ...product, depositType: "PERCENTAGE", depositValue: "25" } }).depositDue).toBe(
      "65.00",
    );
    expect(quote({ product: { ...product, depositType: "FIXED", depositValue: "1000" } }).depositDue).toBe(
      "260.00",
    );
  });
});

describe("Cairo time", () => {
  it("converts Cairo wall-clock times to UTC across daylight saving time", () => {
    expect(cairoToUtc("2027-01-15", "08:00").toISOString()).toBe("2027-01-15T06:00:00.000Z"); // UTC+2 in winter
    expect(cairoToUtc("2027-07-15", "08:00").toISOString()).toBe("2027-07-15T05:00:00.000Z"); // UTC+3 in summer
    const at = cairoToUtc("2027-07-15", "23:30");
    expect([cairoDate(at), cairoTime(at)]).toEqual(["2027-07-15", "23:30"]);
  });

  it("does calendar arithmetic on plain dates", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(weekday("2027-03-07")).toBe(0); // a Sunday
  });
});

describe("availability rules", () => {
  const rule = {
    id: "r1",
    dateFrom: null,
    dateTo: null,
    daysOfWeek: null,
    specificDates: null,
    startTimes: ["07:00", "13:30"],
    capacity: 20,
  };

  it("expands weekly rules on the chosen weekdays, inside the rule's own dates", () => {
    const slots = expandRule(
      { ...rule, kind: "WEEKLY", daysOfWeek: [1, 4], dateTo: "2027-03-15" },
      "2027-03-01",
      "2027-03-31",
    );
    expect([...new Set(slots.map((s) => s.date))]).toEqual([
      "2027-03-01",
      "2027-03-04",
      "2027-03-08",
      "2027-03-11",
      "2027-03-15",
    ]);
    expect(slots.filter((s) => s.date === "2027-03-01").map((s) => s.time)).toEqual(["07:00", "13:30"]);
  });

  it("expands date ranges and specific dates, ignoring malformed values", () => {
    expect(
      expandRule(
        { ...rule, kind: "DATE_RANGE", dateFrom: "2027-04-01", dateTo: "2027-04-03" },
        "2027-01-01",
        "2027-12-31",
      ),
    ).toHaveLength(6);
    expect(
      expandRule({ ...rule, kind: "DATE_RANGE", dateFrom: "2027-04-01" }, "2027-01-01", "2027-12-31"),
    ).toHaveLength(0);
    const specific = expandRule(
      {
        ...rule,
        kind: "SPECIFIC_DATES",
        specificDates: ["2027-05-02", "bad", "2026-01-01"],
        startTimes: ["25:00", "09:00"],
      },
      "2027-01-01",
      "2027-12-31",
    );
    expect(specific.map((s) => `${s.date} ${s.time}`)).toEqual(["2027-05-02 09:00"]);
  });

  it("sells a departure only while open, before the cut-off, off blackout dates and with places left", () => {
    const startsAt = cairoToUtc("2027-03-10", "08:00");
    const d = { startsAt, status: "OPEN", capacity: 10, seatsReserved: 6, seatsHeld: 2 };
    const now = new Date("2027-03-08T00:00:00Z");
    const opts = { cutoffHours: 24, blackouts: new Set<string>(), now };
    expect(seatsLeft(d)).toBe(2);
    expect(isBookable(d, { ...opts, seats: 2 })).toBe(true);
    expect(isBookable(d, { ...opts, seats: 3 })).toBe(false);
    expect(isBookable({ ...d, status: "CLOSED" }, opts)).toBe(false);
    expect(isBookable(d, { ...opts, now: new Date(startsAt.getTime() - 23 * 3600_000) })).toBe(false);
    expect(isBookable(d, { ...opts, blackouts: new Set(["2027-03-10"]) })).toBe(false);
  });

  it("works out the earliest date a request may ask for", () => {
    expect(earliestRequestDate(48, new Date("2027-03-01T21:30:00Z"))).toBe("2027-03-03"); // already 2 March in Cairo
  });
});

describe("booking status machine", () => {
  it("allows only the documented transitions", () => {
    expect(canTransition("PENDING", "CONFIRMED")).toBe(true);
    expect(canTransition("PENDING", "AWAITING_PAYMENT")).toBe(true);
    expect(canTransition("AWAITING_PAYMENT", "CONFIRMED")).toBe(true);
    expect(canTransition("CONFIRMED", "CANCELLED")).toBe(true);
    expect(canTransition("CANCELLED", "REFUNDED")).toBe(true);
    expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
    expect(canTransition("CANCELLED", "CONFIRMED")).toBe(false);
    expect(canTransition("IN_PROGRESS", "CANCELLED")).toBe(false);
    expect(canTransition("REFUNDED", "PENDING")).toBe(false);
  });

  it("has an entry for every status and never returns to PENDING", () => {
    expect(Object.keys(TRANSITIONS).sort()).toEqual([...BOOKING_STATUSES].sort());
    for (const s of BOOKING_STATUSES) expect(TRANSITIONS[s]).not.toContain("PENDING");
  });
});

describe("booking references", () => {
  it("are readable and unambiguous", () => {
    const refs = new Set(Array.from({ length: 500 }, newBookingReference));
    expect(refs.size).toBe(500);
    for (const r of refs) expect(r).toMatch(REFERENCE_PATTERN);
  });
});

describe("group price bands (D-068)", () => {
  const tiers = [
    tier("100.00", { paxType: "ADULT" }),
    tier("60.00", { paxType: "CHILD" }),
    tier("80.00", { paxType: "ADULT", minGroupSize: 1, maxGroupSize: 5 }),
    tier("70.00", { paxType: "ADULT", minGroupSize: 6, maxGroupSize: 10 }),
  ];
  const unit = (pax: QuoteInput["pax"], type: "ADULT" | "CHILD" = "ADULT") =>
    quote({ tiers, pax }).lines.find((l) => l.paxType === type)?.unitAmount;

  it("charges the band price per adult for the group size", () => {
    expect(unit({ ADULT: 3, CHILD: 0, INFANT: 0 })).toBe("80.00");
    expect(unit({ ADULT: 6, CHILD: 0, INFANT: 0 })).toBe("70.00");
  });
  it("counts children but not infants, and keeps the child price", () => {
    expect(unit({ ADULT: 4, CHILD: 2, INFANT: 0 })).toBe("70.00");
    expect(unit({ ADULT: 4, CHILD: 2, INFANT: 0 }, "CHILD")).toBe("60.00");
    expect(unit({ ADULT: 5, CHILD: 0, INFANT: 2 })).toBe("80.00");
  });
  it("falls back to the normal price outside every band", () => {
    expect(quote({ tiers, pax: { ADULT: 11, CHILD: 0, INFANT: 0 }, product: { ...product, maxParticipants: 20 } }).lines[0].unitAmount).toBe("100.00");
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  addBookingNote,
  cancelBooking,
  confirmBooking,
  createBooking,
  generateDepartures,
  getBookingForStaff,
  listAvailability,
  listBookings,
  quoteSelection,
  runBookingJobs,
} from "@/server/modules/booking";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import { trackBooking } from "@/server/modules/public/forms";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { lastEmailTo, makeStaff, resetDatabaseRows, uniqueEmail } from "../support/auth-helpers";
import { clearSetting, contact, makeProduct, setSetting, travellers } from "../support/booking-fixtures";

let ip = 0;
const headers = () =>
  new Headers({ "x-forwarded-for": `192.0.2.${(ip = (ip % 250) + 1)}`, "user-agent": "vitest" });

beforeEach(async () => {
  await resetDatabaseRows();
  await clearSetting("booking.requirePrepayment");
});

async function firstDeparture(productId: string, daysAhead = 5) {
  const from = addDays(cairoDate(new Date()), daysAhead);
  const list = await listAvailability("en", productId, from, addDays(from, 7));
  if (!list?.departures[0]) throw new Error("no departure");
  return list.departures[0];
}

function booking(productId: string, departureId: string | undefined, over: Record<string, unknown> = {}) {
  const email = uniqueEmail("traveller");
  return {
    productId,
    departureId,
    pax: { ADULT: 1, CHILD: 0, INFANT: 0 },
    contact: contact(email),
    travellers: travellers(1),
    acceptTerms: true,
    ...over,
  };
}

const seatsOf = (id: string) =>
  db.departure.findUniqueOrThrow({
    where: { id },
    select: { seatsReserved: true, seatsHeld: true, capacity: true },
  });

describe("departures from availability rules", () => {
  it("generates departures for the horizon, idempotently, and follows capacity changes", async () => {
    const p = await makeProduct({ capacity: 8 });
    const first = await generateDepartures({ productId: p.id });
    expect(first.created).toBeGreaterThan(390); // daily for ~400 days
    expect((await generateDepartures({ productId: p.id })).created).toBe(0);

    await db.availabilityRule.updateMany({ where: { productId: p.id }, data: { capacity: 12 } });
    await generateDepartures({ productId: p.id });
    const d = await db.departure.findFirstOrThrow({
      where: { productId: p.id },
      orderBy: { startsAt: "asc" },
    });
    expect(d.capacity).toBe(12);
  });

  it("removes unused departures when a rule stops and closes the ones travellers already booked", async () => {
    const p = await makeProduct({ capacity: 5 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const r = await createBooking("en", booking(p.id, dep.id), { headers: headers() });
    expect(r.ok).toBe(true);

    await db.availabilityRule.updateMany({ where: { productId: p.id }, data: { active: false } });
    const result = await generateDepartures({ productId: p.id });
    expect(result.removed).toBeGreaterThan(390);
    const left = await db.departure.findMany({ where: { productId: p.id } });
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ id: dep.id, status: "CLOSED", seatsReserved: 1 });
  });

  it("hides departures inside the cut-off, on blackout dates and when full", async () => {
    const p = await makeProduct({ capacity: 1, cutoffHours: 72 });
    await generateDepartures({ productId: p.id });
    const today = cairoDate(new Date());
    const soon = await listAvailability("en", p.id, today, addDays(today, 2));
    expect(soon?.departures).toHaveLength(0); // all within 72 hours

    const target = addDays(today, 10);
    expect((await listAvailability("en", p.id, target, target))?.departures).toHaveLength(1);
    await db.blackoutDate.create({
      data: { productId: p.id, date: new Date(`${target}T00:00:00Z`), reason: "Test" },
    });
    expect((await listAvailability("en", p.id, target, target))?.departures).toHaveLength(0);

    const other = addDays(today, 11);
    const dep = (await listAvailability("en", p.id, other, other))!.departures[0];
    expect((await createBooking("en", booking(p.id, dep.id), { headers: headers() })).ok).toBe(true);
    expect((await listAvailability("en", p.id, other, other))?.departures).toHaveLength(0);
  });

  it("refuses bad ranges and unpublished products", async () => {
    const p = await makeProduct();
    const today = cairoDate(new Date());
    expect(await listAvailability("en", p.id, today, addDays(today, 90))).toBeNull();
    expect(await listAvailability("de", p.id, today, today)).toBeNull(); // no German translation
    await db.product.update({ where: { id: p.id }, data: { status: "DRAFT" } });
    expect(await listAvailability("en", p.id, today, today)).toBeNull();
  });
});

describe("booking an instantly bookable product", () => {
  it("confirms at once, prices on the server, stores a snapshot, and can be tracked", async () => {
    const p = await makeProduct({ capacity: 10 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const input = booking(p.id, dep.id, {
      pax: { ADULT: 2, CHILD: 1, INFANT: 0 },
      travellers: travellers(2, 1),
      total: "0.01", // ignored: prices come from the database
    });
    const r = await createBooking("en", input, { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    expect(r.booking).toMatchObject({
      status: "CONFIRMED",
      total: "125.00",
      currency: "USD",
      startTime: "08:00",
    });

    const b = await db.booking.findUniqueOrThrow({
      where: { reference: r.booking.reference },
      include: { lines: true, travellers: true, events: true },
    });
    expect(b).toMatchObject({
      seats: 3,
      seatState: "RESERVED",
      departureId: dep.id,
      contactPhone: "+49 30 1234567",
    });
    expect(
      b.lines
        .map((l) => [l.paxType, l.quantity, l.lineTotal.toString()])
        .sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
    ).toEqual([
      ["ADULT", 2, "100"],
      ["CHILD", 1, "25"],
    ]);
    expect(b.travellers).toHaveLength(3);
    expect(b.events.map((e) => e.type)).toEqual(["created"]);
    expect((b.productSnapshot as { code: string; title: string }).code).toBe(p.code);
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 3, seatsHeld: 0 });

    const mail = lastEmailTo(input.contact.email);
    expect(mail.subject).toContain(r.booking.reference);
    expect(mail.subject).toContain("confirmed");

    const tracked = await trackBooking(
      { reference: r.booking.reference, email: input.contact.email },
      headers(),
    );
    expect(tracked).toMatchObject({
      ok: true,
      booking: { status: "CONFIRMED", travellers: 3, total: "125" },
    });
  });

  it("never sells more places than a departure has, even under parallel requests", async () => {
    const p = await makeProduct({ capacity: 3 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const results = await Promise.all(
      Array.from({ length: 12 }, () => createBooking("en", booking(p.id, dep.id), { headers: headers() })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.error === "soldOut")).toBe(true);
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 3, seatsHeld: 0, capacity: 3 });
    expect(await db.booking.count({ where: { departureId: dep.id } })).toBe(3);
  });

  it("fills the last places exactly with parallel parties of different sizes", async () => {
    const p = await makeProduct({ capacity: 5 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const party = (n: number) =>
      createBooking(
        "en",
        booking(p.id, dep.id, { pax: { ADULT: n, CHILD: 0, INFANT: 0 }, travellers: travellers(n) }),
        { headers: headers() },
      );
    const results = await Promise.all([party(2), party(2), party(2), party(3), party(1), party(1)]);
    const sold = await seatsOf(dep.id);
    expect(sold.seatsReserved).toBeLessThanOrEqual(5);
    const booked = await db.booking.aggregate({ where: { departureId: dep.id }, _sum: { seats: true } });
    expect(booked._sum.seats).toBe(sold.seatsReserved);
    expect(results.some((r) => !r.ok)).toBe(true);
  });

  it("waits for payment when prepayment is required and cancels unpaid bookings after the deadline", async () => {
    await setSetting("booking.requirePrepayment", true);
    await setSetting("booking.paymentHoldHours", 2);
    const p = await makeProduct({ capacity: 4 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const input = booking(p.id, dep.id);
    const r = await createBooking("en", input, { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    expect(r.booking.status).toBe("AWAITING_PAYMENT");
    expect(r.booking.paymentDueAt).toBeTruthy();
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 0, seatsHeld: 1 });
    expect(lastEmailTo(input.contact.email).subject).toContain("payment");

    expect((await runBookingJobs(new Date(Date.now() + 3600_000))).expired).toBe(0);
    expect((await runBookingJobs(new Date(Date.now() + 3 * 3600_000))).expired).toBe(1);
    const b = await db.booking.findUniqueOrThrow({
      where: { reference: r.booking.reference },
      include: { events: true },
    });
    expect(b).toMatchObject({ status: "CANCELLED", seatState: "NONE" });
    expect(b.events.map((e) => e.type)).toContain("payment_expired");
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 0, seatsHeld: 0 });
    expect(lastEmailTo(input.contact.email).subject).toContain("cancelled");
    await clearSetting("booking.paymentHoldHours");
  });

  it("checks travellers, honeypot, terms and rate limits", async () => {
    const p = await makeProduct();
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    expect(
      await createBooking("en", booking(p.id, dep.id, { travellers: travellers(2) }), { headers: headers() }),
    ).toEqual({
      ok: false,
      error: "travellers",
    });
    expect(
      await createBooking("en", booking(p.id, dep.id, { acceptTerms: false }), { headers: headers() }),
    ).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(
      await createBooking("en", booking(p.id, dep.id), { headers: headers(), honeypot: "spam" }),
    ).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(await createBooking("en", booking(p.id, undefined), { headers: headers() })).toEqual({
      ok: false,
      error: "invalid",
    });
    const same = new Headers({ "x-forwarded-for": "192.0.2.254" });
    const results = [];
    for (let i = 0; i < 11; i++)
      results.push(await createBooking("en", booking(p.id, dep.id), { headers: same }));
    expect(results.at(-1)).toEqual({ ok: false, error: "tooManyRequests" });
    expect(await db.booking.count({ where: { productId: p.id } })).toBe(10);
  });
});

describe("booking requests", () => {
  it("holds places for a request until staff confirm it", async () => {
    const p = await makeProduct({ bookingMode: "ON_REQUEST", capacity: 4 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const input = booking(p.id, dep.id, {
      pax: { ADULT: 2, CHILD: 0, INFANT: 0 },
      travellers: travellers(2),
    });
    const r = await createBooking("en", input, { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    expect(r.booking.status).toBe("PENDING");
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 0, seatsHeld: 2 });
    expect(lastEmailTo(input.contact.email).subject).toContain("request");

    const { actor } = await makeStaff(["booking_manager"]);
    const b = await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });
    expect(await confirmBooking(actor, b.id)).toEqual({ ok: true, status: "CONFIRMED" });
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 2, seatsHeld: 0 });
    expect(await db.bookingHold.count({ where: { bookingId: b.id, releasedAt: null } })).toBe(0);
    expect(lastEmailTo(input.contact.email).subject).toContain("confirmed");
    expect(await confirmBooking(actor, b.id)).toEqual({ ok: false, error: "notAllowed" });
  });

  it("releases an expired request hold and re-checks places when staff confirm later", async () => {
    await setSetting("booking.requestHoldHours", 1);
    const p = await makeProduct({ bookingMode: "ON_REQUEST", capacity: 2 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const r = await createBooking("en", booking(p.id, dep.id), { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    const later = new Date(Date.now() + 2 * 3600_000);
    expect((await runBookingJobs(later)).holdsReleased).toBe(1);
    const b = await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });
    expect(b).toMatchObject({ status: "PENDING", seatState: "NONE" });
    expect(await seatsOf(dep.id)).toMatchObject({ seatsHeld: 0 });

    // Meanwhile the departure fills up.
    await db.departure.update({ where: { id: dep.id }, data: { seatsReserved: 2 } });
    const { actor } = await makeStaff(["booking_manager"]);
    expect(await confirmBooking(actor, b.id)).toEqual({ ok: false, error: "noSeats" });
    await db.departure.update({ where: { id: dep.id }, data: { seatsReserved: 1 } });
    expect(await confirmBooking(actor, b.id)).toEqual({ ok: true, status: "CONFIRMED" });
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 2 });
    await clearSetting("booking.requestHoldHours");
  });

  it("accepts a request for a chosen date when the product has no fixed departures", async () => {
    const p = await makeProduct({ bookingMode: "ON_REQUEST", rule: false, cutoffHours: 48 });
    const today = cairoDate(new Date());
    expect(
      await createBooking("en", booking(p.id, undefined, { date: addDays(today, 1) }), {
        headers: headers(),
      }),
    ).toEqual({
      ok: false,
      error: "dateNotAllowed",
    });
    const r = await createBooking("en", booking(p.id, undefined, { date: addDays(today, 20) }), {
      headers: headers(),
    });
    if (!r.ok) throw new Error(r.error);
    expect(r.booking).toMatchObject({ status: "PENDING", travelDate: addDays(today, 20), startTime: null });
    const b = await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });
    expect(b).toMatchObject({ seatState: "NONE", departureId: null });
  });

  it("sells an instant product without departures on the chosen date and sends it to checkout (D-068)", async () => {
    const p = await makeProduct({ bookingMode: "INSTANT", rule: false });
    const date = addDays(cairoDate(new Date()), 20);
    const r = await createBooking("en", booking(p.id, undefined, { date }), { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    expect(r.booking.travelDate).toBe(date);
    expect(r.booking.payPath).toContain(r.booking.reference);
  });
});

describe("coupons", () => {
  it("applies a coupon, counts its use exactly under parallel bookings and frees it on cancellation", async () => {
    const p = await makeProduct({ capacity: 10 });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const code = `TEST${Date.now()}`.slice(0, 20);
    await db.coupon.create({ data: { code, type: "PERCENTAGE", value: "20", maxUses: 1 } });

    const q = await quoteSelection("en", {
      productId: p.id,
      departureId: dep.id,
      pax: { ADULT: 2, CHILD: 0, INFANT: 0 },
      couponCode: code.toLowerCase(),
    });
    expect(q).toMatchObject({
      ok: true,
      quote: { subtotal: "100.00", discountTotal: "20.00", total: "80.00", couponProblem: null },
    });
    expect(
      await quoteSelection("en", {
        productId: p.id,
        departureId: dep.id,
        pax: { ADULT: 1, CHILD: 0, INFANT: 0 },
        couponCode: "NOPE",
      }),
    ).toMatchObject({
      ok: true,
      quote: { couponProblem: "notFound", discountTotal: "0.00" },
    });

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        createBooking("en", booking(p.id, dep.id, { couponCode: code }), { headers: headers() }),
      ),
    );
    const won = results.filter((r) => r.ok);
    expect(won).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.error === "coupon")).toBe(true);
    expect((await db.coupon.findUniqueOrThrow({ where: { code } })).usedCount).toBe(1);

    const b = await db.booking.findUniqueOrThrow({
      where: { reference: won[0].ok ? won[0].booking.reference : "" },
    });
    const { actor } = await makeStaff(["booking_manager"]);
    expect(await cancelBooking(actor, b.id, "Guest changed plans")).toEqual({
      ok: true,
      status: "CANCELLED",
    });
    expect((await db.coupon.findUniqueOrThrow({ where: { code } })).usedCount).toBe(0);
    expect(await db.couponRedemption.count({ where: { bookingId: b.id } })).toBe(0);
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 0 });
  });
});

describe("staff actions and the daily progression", () => {
  it("lets only permitted staff view, confirm, cancel and add notes, with history and audit", async () => {
    const p = await makeProduct({ bookingMode: "ON_REQUEST" });
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id);
    const r = await createBooking("en", booking(p.id, dep.id), { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    const b = await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });

    const support = await makeStaff(["customer_support"]);
    const content = await makeStaff(["content_manager"]);
    const manager = await makeStaff(["booking_manager"]);
    await expect(listBookings(content.actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(confirmBooking(support.actor, b.id)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(cancelBooking(support.actor, b.id, "No reason")).rejects.toBeInstanceOf(AuthorizationError);
    expect(await addBookingNote(support.actor, b.id, "Guest asked about vegetarian lunch.")).toEqual({
      ok: true,
    });

    const list = await listBookings(support.actor, { q: r.booking.reference });
    expect(list.rows.map((x) => x.reference)).toEqual([r.booking.reference]);
    expect(await cancelBooking(manager.actor, b.id, "")).toEqual({ ok: false, error: "invalid" });
    expect(await cancelBooking(manager.actor, b.id, "Boat maintenance on that day")).toEqual({
      ok: true,
      status: "CANCELLED",
    });
    expect(await confirmBooking(manager.actor, b.id)).toEqual({ ok: false, error: "notAllowed" });

    const detail = await getBookingForStaff(support.actor, b.id);
    expect(detail?.events.map((e) => [e.type, e.actor])).toEqual([
      ["created", "System"],
      ["cancelled", "Staff Member"],
    ]);
    expect(detail?.notes.map((n) => n.body)).toEqual(["Guest asked about vegetarian lunch."]);
    expect(
      await db.auditLog.count({
        where: { entityId: b.id, action: { in: ["booking.cancel", "booking.add_note"] } },
      }),
    ).toBe(2);
    expect(await seatsOf(dep.id)).toMatchObject({ seatsReserved: 0, seatsHeld: 0 });
  });

  it("moves confirmed bookings to in progress on the day and to completed afterwards", async () => {
    const p = await makeProduct();
    await generateDepartures({ productId: p.id });
    const dep = await firstDeparture(p.id, 3);
    const r = await createBooking("en", booking(p.id, dep.id), { headers: headers() });
    if (!r.ok) throw new Error(r.error);
    const onTheDay = new Date(`${dep.date}T12:00:00Z`);
    await runBookingJobs(onTheDay);
    expect((await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } })).status).toBe(
      "IN_PROGRESS",
    );
    await runBookingJobs(new Date(`${addDays(dep.date, 1)}T12:00:00Z`));
    const b = await db.booking.findUniqueOrThrow({
      where: { reference: r.booking.reference },
      include: { events: true },
    });
    expect(b.status).toBe("COMPLETED");
    expect(b.events.map((e) => e.type)).toEqual(["created", "started", "completed"]);
  });
});

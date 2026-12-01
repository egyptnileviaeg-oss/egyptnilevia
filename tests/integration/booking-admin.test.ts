import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  assignableStaff,
  assignBooking,
  createBooking,
  exportBookingsCsv,
  generateDepartures,
  getBookingForStaff,
  listAvailability,
  listBookings,
  updateBookingDetails,
} from "@/server/modules/booking";
import { csvCell } from "@/server/modules/booking/staff-edit";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { makeStaff, resetDatabaseRows, uniqueEmail } from "../support/auth-helpers";
import { contact, makeProduct, travellers } from "../support/booking-fixtures";

const headers = () => new Headers({ "x-forwarded-for": "198.51.100.7", "user-agent": "vitest" });

beforeEach(async () => {
  await resetDatabaseRows();
});

async function setup() {
  const p = await makeProduct({ capacity: 40, maxParticipants: 40 });
  await generateDepartures({ productId: p.id });
  const from = addDays(cairoDate(new Date()), 4);
  const dep = (await listAvailability("en", p.id, from, addDays(from, 7)))!.departures[0];
  return { p, dep };
}

describe("staff bookings", () => {
  it("lets a sales agent book by phone with website prices and see only their own bookings", async () => {
    const { p, dep } = await setup();
    const agent = await makeStaff(["sales_agent"]);
    const input = {
      productId: p.id,
      departureId: dep.id,
      pax: { ADULT: 2, CHILD: 1, INFANT: 0 },
      contact: contact(uniqueEmail("phone")),
      travellers: travellers(2, 1),
      acceptTerms: true,
    };
    // Twelve staff bookings in a row: the website's per-IP limit does not apply to staff.
    let last;
    for (let i = 0; i < 12; i++)
      last = await createBooking(
        "en",
        { ...input, contact: contact(uniqueEmail("phone")) },
        { headers: headers(), staff: agent.actor },
      );
    expect(last).toMatchObject({ ok: true, booking: { status: "CONFIRMED", total: "125.00" } });
    const ref = last!.ok ? last!.booking.reference : "";
    const booking = await db.booking.findUniqueOrThrow({
      where: { reference: ref },
      include: { events: true },
    });
    expect(booking).toMatchObject({ source: "dashboard", assignedStaffId: agent.userId });
    expect(booking.events[0]).toMatchObject({ type: "created", actorId: agent.userId });

    // A website booking the agent did not make stays out of their list.
    const web = await createBooking(
      "en",
      { ...input, contact: contact(uniqueEmail("web")) },
      { headers: headers() },
    );
    expect(web.ok).toBe(true);
    const mine = await listBookings(agent.actor, {});
    expect(mine.total).toBe(12);
    expect(mine.rows.every((r) => r.source === "dashboard")).toBe(true);
    const webId = (
      await db.booking.findUniqueOrThrow({ where: { reference: web.ok ? web.booking.reference : "" } })
    ).id;
    expect(await getBookingForStaff(agent.actor, webId)).toBeNull();
    expect(await getBookingForStaff(agent.actor, booking.id)).not.toBeNull();

    // Without booking:create, the dashboard path refuses.
    const support = await makeStaff(["customer_support"]);
    await expect(
      createBooking("en", input, { headers: headers(), staff: support.actor }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("filters, assigns, edits permitted fields and exports CSV safely", async () => {
    const { p, dep } = await setup();
    const ops = await makeStaff(["operations_manager"]);
    const bookingMgr = await makeStaff(["booking_manager"]);
    const r = await createBooking(
      "en",
      {
        productId: p.id,
        departureId: dep.id,
        pax: { ADULT: 1, CHILD: 0, INFANT: 0 },
        contact: { ...contact(uniqueEmail("csv")), name: '=HYPERLINK("http://evil")' },
        travellers: travellers(1),
        acceptTerms: true,
      },
      { headers: headers() },
    );
    expect(r.ok).toBe(true);
    const b = await db.booking.findUniqueOrThrow({
      where: { reference: r.ok ? r.booking.reference : "" },
      include: { travellers: true },
    });

    expect((await listBookings(ops.actor, { departureId: dep.id })).total).toBe(1);
    expect((await listBookings(ops.actor, { from: addDays(dep.date, 1), productId: p.id })).total).toBe(0);
    expect(
      (await listBookings(ops.actor, { from: dep.date, to: dep.date, source: "web", productId: p.id })).total,
    ).toBe(1);
    expect((await listBookings(ops.actor, { assigned: "none", departureId: dep.id })).total).toBe(1);

    expect((await assignableStaff(ops.actor)).map((s) => s.id)).toEqual(
      expect.arrayContaining([ops.userId, bookingMgr.userId]),
    );
    await assignBooking(ops.actor, b.id, bookingMgr.userId);
    expect((await listBookings(bookingMgr.actor, { assigned: "me" })).total).toBe(1);
    await expect(assignBooking(ops.actor, b.id, "nobody")).rejects.toThrow(/active staff/);

    const point = await db.pickupPoint.create({
      data: {
        productId: p.id,
        name: "Marina gate",
        type: "meeting_point",
        destinationId: p.primaryDestinationId,
      },
    });
    const { changed } = await updateBookingDetails(bookingMgr.actor, b.id, {
      contactName: "Layla Hassan",
      contactPhone: "+20 100 000 0000",
      contactCountry: "EG",
      pickupPointId: point.id,
      pickupDetails: "Room 214",
      customerNotes: "",
      travellers: [{ id: b.travellers[0].id, fullName: "Layla M. Hassan" }],
    });
    expect(changed).toEqual(expect.arrayContaining(["contactName", "pickupPointId", "travellers"]));
    const after = await db.booking.findUniqueOrThrow({
      where: { id: b.id },
      include: { travellers: true, events: true },
    });
    expect(after).toMatchObject({ contactName: "Layla Hassan", pickupPointId: point.id, total: b.total });
    expect(after.travellers[0].fullName).toBe("Layla M. Hassan");
    expect(after.events.map((e) => e.type)).toEqual(expect.arrayContaining(["assigned", "edited"]));
    const other = await makeProduct();
    const foreign = await db.pickupPoint.create({
      data: {
        productId: other.id,
        name: "Elsewhere",
        type: "hotel",
        destinationId: other.primaryDestinationId,
      },
    });
    await expect(
      updateBookingDetails(bookingMgr.actor, b.id, {
        contactName: "L",
        contactPhone: "+201000000",
        travellers: [],
      }),
    ).rejects.toThrow();
    await expect(
      updateBookingDetails(bookingMgr.actor, b.id, {
        contactName: "Layla",
        contactPhone: "+201000000",
        pickupPointId: foreign.id,
        travellers: [],
      }),
    ).rejects.toThrow(/pickup point of this product/);

    // Customer support can view and add notes but not change or export.
    const support = await makeStaff(["customer_support"]);
    await expect(updateBookingDetails(support.actor, b.id, {})).rejects.toBeInstanceOf(AuthorizationError);
    await expect(assignBooking(support.actor, b.id, null)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(exportBookingsCsv(support.actor, {})).rejects.toBeInstanceOf(AuthorizationError);

    const csv = await exportBookingsCsv(ops.actor, { departureId: dep.id });
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Reference,Status,Payment/);
    expect(lines[1]).toContain(after.reference);
    expect(lines[1]).toContain("Layla Hassan");
    expect(lines[1]).toContain("Marina gate");
    expect(csvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvCell("-5")).toBe("'-5");
    expect(await db.auditLog.count({ where: { action: "booking.export", actorId: ops.userId } })).toBe(1);
  });
});

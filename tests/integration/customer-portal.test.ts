import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createBooking, generateDepartures, listAvailability } from "@/server/modules/booking";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import {
  claimGuestBookings,
  createTicket,
  exportMyData,
  getMyBooking,
  getMyTicket,
  getTicketForStaff,
  listMyBookings,
  listMyNotifications,
  listMyPayments,
  listReviewable,
  listTicketsForStaff,
  markAllRead,
  markRead,
  readMyProfile,
  replyToMyTicket,
  setTicketStatus,
  staffReply,
  submitReview,
  unreadCount,
  updateMyProfile,
} from "@/server/modules/customer";
import { matchPortalRoute, portalRecordVisible } from "@/server/modules/customer/exists";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import {
  auth,
  lastEmailTo,
  makeStaff,
  resetDatabaseRows,
  signIn,
  signUpAndVerify,
  uniqueEmail,
} from "../support/auth-helpers";
import { clearSetting, contact, makeProduct, travellers } from "../support/booking-fixtures";

let ip = 0;
const headers = () =>
  new Headers({ "x-forwarded-for": `198.51.100.${(ip = (ip % 250) + 1)}`, "user-agent": "vitest" });

beforeEach(async () => {
  await resetDatabaseRows();
  await clearSetting("booking.requirePrepayment");
});

async function customer(verified = true) {
  const email = uniqueEmail("portal");
  if (verified) await signUpAndVerify(email);
  else
    await auth().api.signUpEmail({
      body: { name: "Unverified Customer", email, password: "correct-horse-battery-staple" },
    });
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, email, name: u.name, emailVerified: u.emailVerified };
}

async function bookFor(productId: string, email: string, customerId: string | null) {
  await generateDepartures({ productId });
  const from = addDays(cairoDate(new Date()), 5);
  const dep = (await listAvailability("en", productId, from, addDays(from, 7)))!.departures[0];
  const r = await createBooking(
    "en",
    {
      productId,
      departureId: dep.id,
      pax: { ADULT: 2, CHILD: 0, INFANT: 0 },
      contact: contact(email),
      travellers: travellers(2),
      acceptTerms: true,
    },
    { headers: headers(), customerId },
  );
  if (!r.ok) throw new Error(`booking failed: ${r.error}`);
  return r.booking.reference;
}

const subject = () => "";

describe("bookings in the customer portal", () => {
  it("shows a customer only their own bookings; another customer's reference is not found", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);

    const mine = await getMyBooking(a.id, ref);
    expect(mine?.reference).toBe(ref);
    expect(mine?.total).toBe("100.00");
    expect(mine?.balance).toBe("100.00");
    expect(mine?.travellers).toHaveLength(2);
    expect(mine?.events.map((e) => e.type)).toContain("created");

    expect(await getMyBooking(b.id, ref)).toBeNull();
    expect(await getMyBooking(a.id, "NOT-A-REF")).toBeNull();
    expect((await listMyBookings(b.id)).upcoming).toHaveLength(0);
    expect((await listMyBookings(a.id)).upcoming.map((x) => x.reference)).toEqual([ref]);
  });

  it("claims guest bookings made with the same email only once the address is verified", async () => {
    const p = await makeProduct();
    const unverified = await customer(false);
    const guestRef = await bookFor(p.id, unverified.email, null);
    expect(await claimGuestBookings(unverified)).toBe(0);
    expect(await getMyBooking(unverified.id, guestRef)).toBeNull();

    const verified = await customer();
    const ref = await bookFor(p.id, verified.email.toUpperCase(), null);
    expect(await claimGuestBookings(verified)).toBe(1);
    expect((await getMyBooking(verified.id, ref))?.reference).toBe(ref);
    // Bookings already linked to someone are never moved.
    expect(await claimGuestBookings(verified)).toBe(0);
  });

  it("lists balances with exact decimal amounts", async () => {
    const p = await makeProduct();
    const a = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    await db.booking.update({ where: { reference: ref }, data: { amountPaid: "33.33" } });
    const { balances } = await listMyPayments(a.id);
    expect(balances.find((x) => x.reference === ref)?.due).toBe("66.67");
  });
});

describe("notifications", () => {
  it("are created for account bookings and can only be marked read by their owner", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    const { rows } = await listMyNotifications(a.id);
    expect(rows[0]).toMatchObject({
      type: "booking.confirmed",
      title: ref,
      link: `/customer/bookings/${ref}`,
    });
    expect(await unreadCount(a.id)).toBe(1);

    await markRead(b.id, rows[0].id);
    expect(await unreadCount(a.id)).toBe(1);
    await markRead(a.id, rows[0].id);
    expect(await unreadCount(a.id)).toBe(0);
    await bookFor(p.id, a.email, a.id);
    await markAllRead(a.id);
    expect(await unreadCount(a.id)).toBe(0);
  });
});

describe("support requests", () => {
  it("runs a request from customer to staff and back, keeping other customers out", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);

    const created = await createTicket(
      a,
      "en",
      { kind: "BOOKING", body: "Can we be picked up from the marina?", bookingReference: ref.toLowerCase() },
      (_, r) => `Question about booking ${r}`,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.reference).toMatch(/^SUP-[0-9A-Z]{4}-[0-9A-Z]{4}$/);

    expect(await getMyTicket(b.id, created.reference)).toBeNull();
    expect(
      await replyToMyTicket(b.id, created.reference, "Trying to write into someone else's request"),
    ).toEqual({
      ok: false,
      error: "notFound",
    });

    const support = await makeStaff(["customer_support"]);
    const list = await listTicketsForStaff(support.actor, { q: created.reference });
    expect(list.rows).toHaveLength(1);
    const id = list.rows[0].id;
    expect(await staffReply(support.actor, id, "Yes, the marina is on our route.")).toEqual({ ok: true });

    const thread = await getMyTicket(a.id, created.reference);
    expect(thread?.status).toBe("REPLIED");
    expect(thread?.messages.map((m) => m.fromStaff)).toEqual([false, true]);
    expect(lastEmailTo(a.email).subject).toContain(created.reference);
    expect((await listMyNotifications(a.id)).rows[0]).toMatchObject({
      type: "support.reply",
      title: created.reference,
    });

    expect(await replyToMyTicket(a.id, created.reference, "Thank you, see you there!")).toEqual({ ok: true });
    expect((await getMyTicket(a.id, created.reference))?.status).toBe("OPEN");

    const staffView = await getTicketForStaff(support.actor, id);
    expect(staffView?.messages.map((m) => m.author)).toEqual([a.name, "Staff Member", a.name]);
    expect(await setTicketStatus(support.actor, id, "CLOSED")).toEqual({ ok: true });
    expect(await setTicketStatus(support.actor, id, "NOPE")).toEqual({ ok: false, error: "invalid" });
  });

  it("refuses other customers' bookings, duplicate cancellations and cancelling closed bookings", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    const body = "Please cancel, our flight was moved.";

    expect(await createTicket(b, "en", { kind: "BOOKING", body, bookingReference: ref }, subject)).toEqual({
      ok: false,
      error: "bookingNotFound",
    });
    expect(await createTicket(a, "en", { kind: "CANCELLATION", body }, subject)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(
      (await createTicket(a, "en", { kind: "CANCELLATION", body, bookingReference: ref }, subject)).ok,
    ).toBe(true);
    expect(
      await createTicket(a, "en", { kind: "CANCELLATION", body, bookingReference: ref }, subject),
    ).toEqual({
      ok: false,
      error: "alreadyOpen",
    });
    expect((await getMyBooking(a.id, ref))?.openCancellation).toMatch(/^SUP-/);

    await db.booking.update({ where: { reference: ref }, data: { status: "COMPLETED" } });
    await db.supportTicket.updateMany({ where: { customerId: a.id }, data: { status: "CLOSED" } });
    expect(
      await createTicket(a, "en", { kind: "CANCELLATION", body, bookingReference: ref }, subject),
    ).toEqual({
      ok: false,
      error: "notCancellable",
    });
    expect(await createTicket(a, "en", { kind: "GENERAL", body }, subject)).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  it("is limited to staff with the support permission", async () => {
    const finance = await makeStaff(["finance_manager"]);
    await expect(listTicketsForStaff(finance.actor)).rejects.toBeInstanceOf(AuthorizationError);
    const readOnly = await makeStaff(["read_only"]);
    await expect(staffReply(readOnly.actor, "x", "A reply that should be refused.")).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});

describe("reviews", () => {
  it("accept one review per completed booking of the customer", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    const review = {
      bookingReference: ref,
      rating: "5",
      title: "Lovely day",
      body: "Calm water, friendly crew and very good lunch on board.",
      displayName: "Anna",
      country: "de",
    };
    expect(await submitReview(a.id, "en", review)).toEqual({ ok: false, error: "notEligible" });
    expect(await listReviewable(a.id)).toHaveLength(0);

    await db.booking.update({ where: { reference: ref }, data: { status: "COMPLETED" } });
    expect((await listReviewable(a.id)).map((r) => r.reference)).toEqual([ref]);
    expect(await submitReview(b.id, "en", review)).toEqual({ ok: false, error: "notEligible" });
    expect((await submitReview(a.id, "en", { ...review, body: "Too short" })).ok).toBe(false);
    expect(await submitReview(a.id, "en", review)).toEqual({ ok: true });
    expect(await submitReview(a.id, "en", review)).toEqual({ ok: false, error: "notEligible" });

    const saved = await db.review.findFirstOrThrow({ where: { customerId: a.id } });
    expect(saved).toMatchObject({ status: "PENDING", rating: 5, country: "DE", productId: p.id });
  });
});

describe("profile and data", () => {
  it("validates and saves the profile", async () => {
    const a = await customer();
    expect(
      await updateMyProfile(a.id, { name: "A", phone: "", country: "", preferredLocale: "en" }),
    ).toMatchObject({ ok: false, field: "name" });
    expect(
      await updateMyProfile(a.id, {
        name: "Anna Weber",
        phone: "call me",
        country: "",
        preferredLocale: "en",
      }),
    ).toMatchObject({ ok: false, field: "phone" });
    expect(
      await updateMyProfile(a.id, {
        name: "Anna Weber",
        phone: "+49 30 1234567",
        country: "de",
        preferredLocale: "it",
      }),
    ).toEqual({ ok: true, locale: "it" });
    expect(await readMyProfile(a.id)).toMatchObject({
      name: "Anna Weber",
      phone: "+49 30 1234567",
      country: "DE",
      preferredLocale: "it",
    });
  });

  it("exports the customer's own data without secrets", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    await bookFor(p.id, b.email, b.id);
    const data = (await exportMyData(a.id))!;
    const text = JSON.stringify(data);
    expect(text).toContain(ref);
    expect(text).toContain(a.email);
    expect(text).not.toContain(b.email);
    expect(text).not.toMatch(/password|secret|token/i);
  });
});

describe("real 404 for portal records that are not the customer's own", () => {
  it("matches portal detail addresses only", () => {
    expect(matchPortalRoute(["customer", "bookings", "nlv-abcd-1234"])).toEqual({
      kind: "booking",
      reference: "NLV-ABCD-1234",
    });
    expect(matchPortalRoute(["customer", "support", "SUP-ABCD-1234"])).toEqual({
      kind: "ticket",
      reference: "SUP-ABCD-1234",
    });
    expect(matchPortalRoute(["customer", "support", "new"])).toBeNull();
    expect(matchPortalRoute(["customer", "bookings"])).toBeNull();
    expect(matchPortalRoute(["excursions", "x"])).toBeNull();
  });

  it("lets only the owner through; visitors without a session go on to sign in", async () => {
    const p = await makeProduct();
    const a = await customer();
    const b = await customer();
    const ref = await bookFor(p.id, a.email, a.id);
    const route = { kind: "booking" as const, reference: ref };
    expect(await portalRecordVisible((await signIn(a.email)).headers, route)).toBe(true);
    expect(await portalRecordVisible((await signIn(b.email)).headers, route)).toBe(false);
    expect(await portalRecordVisible(new Headers(), route)).toBe(true);
  });
});

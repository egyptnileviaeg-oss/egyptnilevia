import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import {
  cancelBooking,
  createBooking,
  generateDepartures,
  listAvailability,
  runBookingJobs,
} from "@/server/modules/booking";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import {
  exportPaymentsCsv,
  getPayView,
  handlePayPalEvent,
  listOutstanding,
  payToken,
  paymentProof,
  recordPayment,
  refundPayment,
  revenueReport,
  savePaymentMethod,
  setRequirePrepayment,
  settlePayPalOrder,
  startPayPal,
  submitManualPayment,
  verifyPayment,
} from "@/server/modules/payments";
import { resetPayPalToken } from "@/server/modules/payments/paypal";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { lastEmailTo, makeStaff, resetDatabaseRows, uniqueEmail } from "../support/auth-helpers";
import { clearSetting, contact, makeProduct, setSetting, travellers } from "../support/booking-fixtures";

// PayPal sandbox credentials for this file only; every PayPal call goes to the fake below.
process.env.PAYPAL_CLIENT_ID = "test-client-id-0001";
process.env.PAYPAL_CLIENT_SECRET = "test-client-secret-0001";
process.env.PAYPAL_WEBHOOK_ID = "WH-TEST-0001";

let ip = 0;
const headers = () =>
  new Headers({ "x-forwarded-for": `198.51.100.${(ip = (ip % 250) + 1)}`, "user-agent": "vitest" });

/** A small stand-in for the PayPal REST API, recording every call. */
function fakePayPal() {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let n = 0;
  const orders = new Map<string, { amount: string; captured?: string }>();
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    expect(u.host).toBe("api-m.sandbox.paypal.com");
    const body =
      init?.body && typeof init.body === "string" && init.body.startsWith("{")
        ? JSON.parse(init.body)
        : init?.body;
    calls.push({ method: init?.method ?? "GET", path: u.pathname, body });
    if (u.pathname === "/v1/oauth2/token") return json({ access_token: "A21-test", expires_in: 32000 });
    if (u.pathname === "/v2/checkout/orders") {
      const id = `ORDER${++n}X${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      orders.set(id, {
        amount: (body as { purchase_units: { amount: { value: string } }[] }).purchase_units[0].amount.value,
      });
      return json(
        {
          id,
          status: "PAYER_ACTION_REQUIRED",
          links: [{ rel: "payer-action", href: `https://www.sandbox.paypal.com/checkoutnow?token=${id}` }],
        },
        201,
      );
    }
    const capture = u.pathname.match(/^\/v2\/checkout\/orders\/(\w+)\/capture$/);
    if (capture) {
      const o = orders.get(capture[1])!;
      if (o.captured)
        return json({ name: "UNPROCESSABLE_ENTITY", details: [{ issue: "ORDER_ALREADY_CAPTURED" }] }, 422);
      o.captured = `CAP-${capture[1]}`;
      return json(orderBody(capture[1], o), 201);
    }
    const get = u.pathname.match(/^\/v2\/checkout\/orders\/(\w+)$/);
    if (get) return json(orderBody(get[1], orders.get(get[1])!));
    const refund = u.pathname.match(/^\/v2\/payments\/captures\/([\w-]+)\/refund$/);
    if (refund) return json({ id: `REF-${refund[1]}-${++n}`, status: "COMPLETED" }, 201);
    if (u.pathname === "/v1/notifications/verify-webhook-signature")
      return json({ verification_status: "SUCCESS" });
    return json({ message: "not found" }, 404);
  });
  const orderBody = (id: string, o: { amount: string; captured?: string }) => ({
    id,
    status: o.captured ? "COMPLETED" : "APPROVED",
    purchase_units: [
      {
        payments: {
          captures: o.captured
            ? [{ id: o.captured, status: "COMPLETED", amount: { value: o.amount, currency_code: "USD" } }]
            : [],
        },
      },
    ],
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

async function enable(code: "PAYPAL" | "BANK_TRANSFER" | "INSTAPAY", allowsDeposit = true) {
  const admin = await makeStaff(["super_admin"]);
  await savePaymentMethod(admin.actor, code, {
    enabled: true,
    sortOrder: 0,
    allowsDeposit,
    translations: {
      en: {
        label: code === "PAYPAL" ? "PayPal" : "Bank transfer",
        instructions: code === "PAYPAL" ? "" : "Account 123, Example Bank, Hurghada",
      },
    },
  });
}

async function awaitingBooking(over: { deposit?: string; adults?: number } = {}) {
  await setSetting("booking.requirePrepayment", true);
  const p = await makeProduct({ capacity: 6 });
  if (over.deposit)
    await db.product.update({
      where: { id: p.id },
      data: { depositType: "PERCENTAGE", depositValue: over.deposit },
    });
  await generateDepartures({ productId: p.id });
  const from = addDays(cairoDate(new Date()), 5);
  const dep = (await listAvailability("en", p.id, from, addDays(from, 7)))!.departures[0];
  const email = uniqueEmail("payer");
  const adults = over.adults ?? 2;
  const r = await createBooking(
    "en",
    {
      productId: p.id,
      departureId: dep.id,
      pax: { ADULT: adults, CHILD: 0, INFANT: 0 },
      contact: contact(email),
      travellers: travellers(adults),
      acceptTerms: true,
    },
    { headers: headers() },
  );
  if (!r.ok) throw new Error(r.error);
  expect(r.booking.status).toBe("AWAITING_PAYMENT");
  expect(r.booking.payPath).toContain(`/en/pay/${r.booking.reference}?k=`);
  const b = await db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });
  return { ref: b.reference, id: b.id, email, k: payToken(b.reference), departureId: dep.id };
}

const pdf = () =>
  new File([Buffer.from("%PDF-1.4\n% test receipt\n")], "receipt.pdf", { type: "application/pdf" });

beforeEach(async () => {
  await resetDatabaseRows();
  resetPayPalToken();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await clearSetting("booking.requirePrepayment");
});
afterAll(async () => {
  // Leave the methods as the seed has them (switched off) for the other test files.
  await db.paymentMethod.updateMany({ data: { enabled: false, translations: {} } });
});

describe("PayPal", () => {
  it("captures on return, confirms the booking once, and ignores repeated webhooks", async () => {
    const paypal = fakePayPal();
    await enable("PAYPAL");
    const b = await awaitingBooking();
    expect(await getPayView(b.ref, "wrong-token-000000000000", "en")).toBeNull();
    const view = await getPayView(b.ref, b.k, "en");
    expect(view).toMatchObject({ payable: true, due: "100.00", deposit: null });
    expect(view!.methods.map((m) => m.code)).toEqual(["PAYPAL"]);

    const start = await startPayPal(b.ref, b.k, "balance", "en", headers());
    expect(start).toEqual({ ok: true, url: expect.stringContaining("sandbox.paypal.com/checkoutnow") });
    const order = paypal.calls.find((c) => c.path === "/v2/checkout/orders")!.body as {
      purchase_units: { amount: { value: string } }[];
    };
    expect(order.purchase_units[0].amount.value).toBe("100.00"); // worked out on the server

    const payment = await db.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    expect(payment.status).toBe("CREATED");
    expect(await settlePayPalOrder(payment.providerOrderId!)).toBe("paid");
    let booking = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(booking).toMatchObject({
      status: "CONFIRMED",
      paymentStatus: "FULLY_PAID",
      seatState: "RESERVED",
      paymentDueAt: null,
    });
    expect(booking.amountPaid.toFixed(2)).toBe("100.00");
    expect(await db.departure.findUniqueOrThrow({ where: { id: b.departureId } })).toMatchObject({
      seatsHeld: 0,
      seatsReserved: 2,
    });
    expect(lastEmailTo(b.email).subject).toMatch(/confirmed/);

    // The same order again (return page reloaded) and the webhooks change nothing.
    expect(await settlePayPalOrder(payment.providerOrderId!)).toBe("paid");
    const event = {
      id: `WH-EVT-${crypto.randomUUID()}`,
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: {
        id: `CAP-${payment.providerOrderId}`,
        status: "COMPLETED",
        amount: { value: "100.00", currency_code: "USD" },
        supplementary_data: { related_ids: { order_id: payment.providerOrderId! } },
      },
    };
    expect(await handlePayPalEvent(event)).toBe("processed");
    expect(await handlePayPalEvent(event)).toBe("duplicate");
    booking = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(booking.amountPaid.toFixed(2)).toBe("100.00");
    expect(await db.payment.count({ where: { bookingId: b.id, status: "COMPLETED" } })).toBe(1);
    expect(paypal.calls.filter((c) => c.path.endsWith("/capture"))).toHaveLength(1);
    expect((await getPayView(b.ref, b.k, "en"))!.payable).toBe(false);
  });

  it("captures from the webhook when the traveller never comes back, and refunds through PayPal", async () => {
    const paypal = fakePayPal();
    await enable("PAYPAL");
    const b = await awaitingBooking();
    await startPayPal(b.ref, b.k, "balance", "en", headers());
    const payment = await db.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    expect(
      await handlePayPalEvent({
        id: `WH-EVT-${crypto.randomUUID()}`,
        event_type: "CHECKOUT.ORDER.APPROVED",
        resource: { id: payment.providerOrderId! },
      }),
    ).toBe("processed");
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("CONFIRMED");

    const sales = await makeStaff(["sales_agent"]);
    await expect(
      refundPayment(sales.actor, payment.id, { amount: "10", reason: "Goodwill" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    const finance = await makeStaff(["finance_manager"]);
    const admin = await makeStaff(["super_admin"]);
    await expect(
      refundPayment(finance.actor, payment.id, { amount: "100.01", reason: "Too much" }),
    ).rejects.toThrow(/At most 100.00/);
    await refundPayment(finance.actor, payment.id, { amount: "30", reason: "One traveller cannot come" });
    let booking = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(booking).toMatchObject({ status: "CONFIRMED", paymentStatus: "PARTIALLY_REFUNDED" });
    expect(booking.amountRefunded.toFixed(2)).toBe("30.00");
    expect(lastEmailTo(b.email).subject).toMatch(/refund/);

    expect((await cancelBooking(admin.actor, b.id, "Weather: boats not allowed out")).ok).toBe(true);
    expect((await listOutstanding(finance.actor)).toReturn.map((x) => x.reference)).toContain(b.ref);
    await refundPayment(finance.actor, payment.id, { amount: "70", reason: "Trip cancelled by us" });
    booking = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(booking).toMatchObject({ status: "REFUNDED", paymentStatus: "REFUNDED" });
    expect(paypal.calls.filter((c) => c.path.endsWith("/refund"))).toHaveLength(2);
  });
});

describe("manual payments", () => {
  it("keeps a booking whose transfer is being checked, rejects with a reason and approves a second try", async () => {
    await enable("BANK_TRANSFER");
    const b = await awaitingBooking();
    expect(
      await submitManualPayment(b.ref, b.k, { method: "BANK_TRANSFER", choice: "balance" }, null, headers()),
    ).toEqual({ ok: false, error: "proofMissing" });
    const fake = new File([Buffer.from("<html>not a receipt</html>")], "x.pdf");
    expect(
      await submitManualPayment(b.ref, b.k, { method: "BANK_TRANSFER", choice: "balance" }, fake, headers()),
    ).toEqual({ ok: false, error: "proofType" });
    expect(
      await submitManualPayment(b.ref, b.k, { method: "BANK_TRANSFER", choice: "balance" }, pdf(), headers()),
    ).toEqual({ ok: true });
    expect(lastEmailTo(b.email).subject).toMatch(/checking your payment/);
    const first = await db.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    expect(first).toMatchObject({ status: "PENDING_VERIFICATION", method: "BANK_TRANSFER" });
    expect(first.amount.toFixed(2)).toBe("100.00");
    expect((await getPayView(b.ref, b.k, "en"))!.payable).toBe(false); // the whole balance is being checked

    // Past the deadline, a booking with a transfer being checked is not cancelled.
    await runBookingJobs(new Date(Date.now() + 48 * 3600_000));
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("AWAITING_PAYMENT");

    const finance = await makeStaff(["finance_manager"]);
    const content = await makeStaff(["content_manager"]);
    expect((await paymentProof(finance.actor, first.id))?.mime).toBe("application/pdf");
    await expect(paymentProof(content.actor, first.id)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      verifyPayment(finance.actor, first.id, { decision: "reject", reason: "" }),
    ).rejects.toThrow();
    await verifyPayment(finance.actor, first.id, {
      decision: "reject",
      reason: "No transfer with this amount arrived.",
    });
    expect(lastEmailTo(b.email).text).toContain("No transfer with this amount arrived.");
    await expect(verifyPayment(finance.actor, first.id, { decision: "approve" })).rejects.toThrow(
      /already checked/,
    );

    expect(
      await submitManualPayment(
        b.ref,
        b.k,
        { method: "BANK_TRANSFER", choice: "balance", customerReference: "TRX-99812" },
        null,
        headers(),
      ),
    ).toEqual({ ok: true });
    const second = await db.payment.findFirstOrThrow({
      where: { bookingId: b.id, status: "PENDING_VERIFICATION" },
    });
    const r = await verifyPayment(finance.actor, second.id, { decision: "approve" });
    expect(r.confirmed).toBe(true);
    expect(await db.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({
      status: "CONFIRMED",
      paymentStatus: "FULLY_PAID",
    });
  });

  it("takes a deposit, then the rest in cash, and reports revenue with a CSV", async () => {
    await enable("BANK_TRANSFER");
    const b = await awaitingBooking({ deposit: "20" });
    const view = await getPayView(b.ref, b.k, "en");
    expect(view).toMatchObject({ due: "100.00", deposit: "20.00" });
    expect(
      await submitManualPayment(
        b.ref,
        b.k,
        { method: "BANK_TRANSFER", choice: "deposit", customerReference: "DEP-1" },
        null,
        headers(),
      ),
    ).toEqual({ ok: true });
    const finance = await makeStaff(["finance_manager"]);
    const dep = await db.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    expect(dep.amount.toFixed(2)).toBe("20.00");
    await verifyPayment(finance.actor, dep.id, { decision: "approve" });
    expect(await db.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({
      status: "CONFIRMED",
      paymentStatus: "DEPOSIT_PAID",
    });
    expect(await getPayView(b.ref, b.k, "en")).toMatchObject({ due: "80.00", deposit: null });

    await expect(
      recordPayment(finance.actor, b.id, {
        method: "CASH_ON_SITE",
        amount: "80",
        paidOn: addDays(cairoDate(new Date()), 2),
      }),
    ).rejects.toThrow(/future/);
    await recordPayment(finance.actor, b.id, {
      method: "CASH_ON_SITE",
      amount: "80",
      paidOn: cairoDate(new Date()),
    });
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).paymentStatus).toBe("FULLY_PAID");
    expect((await listOutstanding(finance.actor)).owed.map((x) => x.reference)).not.toContain(b.ref);

    const report = await revenueReport(finance.actor, {});
    const cash = report.rows.find((r) => r.method === "CASH_ON_SITE");
    expect(Number(cash?.received)).toBeGreaterThanOrEqual(80);
    const { csv } = await exportPaymentsCsv(finance.actor, {});
    expect(csv.split("\r\n")[0]).toContain("Booking");
    expect(csv).toContain(b.ref);
    const accountant = await makeStaff(["sales_agent"]);
    await expect(revenueReport(accountant.actor, {})).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("checks the payment settings before switching methods on", async () => {
    const admin = await makeStaff(["super_admin"]);
    await expect(
      savePaymentMethod(admin.actor, "INSTAPAY", {
        enabled: true,
        sortOrder: 1,
        allowsDeposit: true,
        translations: { en: { label: "InstaPay", instructions: "" } },
      }),
    ).rejects.toThrow(/payment details/);
    await db.paymentMethod.updateMany({ data: { enabled: false } });
    await expect(setRequirePrepayment(admin.actor, true)).rejects.toThrow(/at least one way/);
    const content = await makeStaff(["content_manager"]);
    await expect(setRequirePrepayment(content.actor, false)).rejects.toBeInstanceOf(AuthorizationError);
  });
});

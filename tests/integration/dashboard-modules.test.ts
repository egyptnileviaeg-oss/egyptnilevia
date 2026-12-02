import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  getCustomer,
  listCustomers,
  listGuestBookers,
  saveCustomerNotes,
} from "@/server/modules/admin/customers";
import { bookingReport, bookingReportCsv, overviewMetrics, readPeriod } from "@/server/modules/admin/reports";
import { listReviewsForStaff, moderateReview } from "@/server/modules/admin/reviews";
import { readGeneralSettings, saveGeneralSettings } from "@/server/modules/admin/settings";
import { createBooking, generateDepartures, listAvailability } from "@/server/modules/booking";
import { getBookingSettings } from "@/server/modules/booking/settings";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import {
  archiveDestination,
  createDestination,
  deleteCategory,
  getDestinationForEdit,
  listCategoriesForStaff,
  listDestinationsForStaff,
  moveDestination,
  saveCategory,
  saveDestinationSettings,
  saveDestinationText,
  setDestinationStatus,
} from "@/server/modules/catalog-admin/destinations";
import { uploadImage } from "@/server/modules/media/library";
import {
  assignEnquiry,
  convertEnquiry,
  enquiryHandlers,
  getEnquiry,
  listEnquiries,
} from "@/server/modules/enquiries";
import { readCompany } from "@/server/modules/public/queries";
import {
  deleteCoupon,
  exportSubscribersCsv,
  listCoupons,
  saveCoupon,
  setCouponActive,
} from "@/server/modules/admin/marketing";
import { systemHealth } from "@/server/modules/admin/health";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import {
  createRole,
  deleteRole,
  listRolesForStaff,
  setStaffRoles,
  updateRolePermissions,
} from "@/server/modules/staff/staff-service";
import { loadStaffActor } from "@/server/modules/rbac/authorize";
import sharp from "sharp";
import { makeStaff, resetDatabaseRows, signUpAndVerify, uniqueEmail } from "../support/auth-helpers";
import { contact, makeProduct, travellers } from "../support/booking-fixtures";

beforeEach(async () => {
  await resetDatabaseRows();
});

const headers = () => new Headers({ "x-forwarded-for": "203.0.113.9", "user-agent": "vitest" });

async function customer(prefix: string) {
  const email = await signUpAndVerify(uniqueEmail(prefix));
  const { id: userId } = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  return { email, userId };
}

async function bookingFor(productId: string, email = uniqueEmail("guest"), customerId?: string) {
  await generateDepartures({ productId });
  const from = addDays(cairoDate(new Date()), 4);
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
  if (!r.ok) throw new Error(r.error);
  return db.booking.findUniqueOrThrow({ where: { reference: r.booking.reference } });
}

describe("destinations and categories", () => {
  it("creates, writes, publishes and archives a destination with the right permissions", async () => {
    const tours = await makeStaff(["tour_manager"]);
    const content = await makeStaff(["content_manager"]);
    const { id } = await createDestination(tours.actor, { name: "Siwa Oasis" });
    let d = (await getDestinationForEdit(tours.actor, id))!;
    expect(d).toMatchObject({ key: "siwa-oasis", status: "DRAFT" });
    await expect(setDestinationStatus(tours.actor, id, "PUBLISHED")).rejects.toThrow(/Publish the texts/);
    await expect(
      saveDestinationText(tours.actor, id, "en", { name: "Siwa Oasis", intro: "", status: "PUBLISHED" }),
    ).rejects.toThrow(/introduction/);
    await saveDestinationText(tours.actor, id, "en", {
      name: "Siwa Oasis",
      intro: "Palm groves and salt lakes in the Western Desert.",
      body: "## Why go\nQuiet.",
      status: "PUBLISHED",
    });
    await saveDestinationText(tours.actor, id, "ar", { name: "واحة سيوة", intro: "", status: "DRAFT" });
    await expect(setDestinationStatus(tours.actor, id, "PUBLISHED")).rejects.toThrow(/main photo/);
    const img = await uploadImage(content.actor, {
      name: "siwa.jpg",
      bytes: await sharp({
        create: { width: 900, height: 600, channels: 3, background: { r: 200, g: 170, b: 90 } },
      })
        .jpeg()
        .toBuffer(),
    });
    await saveDestinationSettings(tours.actor, id, {
      heroAssetId: img.id,
      latitude: "29.2032",
      longitude: "25.5195",
      sortOrder: "20",
    });
    await setDestinationStatus(tours.actor, id, "PUBLISHED");
    d = (await getDestinationForEdit(tours.actor, id))!;
    expect(d).toMatchObject({ status: "PUBLISHED", latitude: "29.2032", sortOrder: 20 });
    expect(d.translations.ar).toMatchObject({ name: "واحة سيوة", slug: "واحة-سيوة", status: "DRAFT" });

    await expect(createDestination(content.actor, { name: "Nope" })).rejects.toBeInstanceOf(
      AuthorizationError,
    );
    await expect(
      saveDestinationText(content.actor, id, "en", { name: "X y", status: "DRAFT" }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    // In use as a product's main destination: archiving is refused.
    const p = await makeProduct();
    await db.product.update({ where: { id: p.id }, data: { primaryDestinationId: id } });
    const admin = await makeStaff(["admin"]);
    await expect(archiveDestination(admin.actor, id)).rejects.toThrow(/Move them first/);
    await db.product.update({ where: { id: p.id }, data: { deletedAt: new Date() } });
    await archiveDestination(admin.actor, id);
    expect(await getDestinationForEdit(admin.actor, id)).toBeNull();
  });

  it("saves category names per language and protects categories in use", async () => {
    const tours = await makeStaff(["tour_manager"]);
    await expect(
      saveCategory(tours.actor, { appliesTo: ["EXCURSION"], names: { de: { name: "Nur Deutsch" } } }),
    ).rejects.toThrow(/English name/);
    const { id } = await saveCategory(tours.actor, {
      appliesTo: ["EXCURSION", "TOUR"],
      sortOrder: 9,
      names: {
        en: { name: "Birdwatching", published: true },
        de: { name: "Vogelbeobachtung", published: false },
      },
    });
    let c = (await listCategoriesForStaff(tours.actor)).find((x) => x.id === id)!;
    expect(c).toMatchObject({ key: "birdwatching", appliesTo: ["EXCURSION", "TOUR"] });
    expect(c.names.de).toMatchObject({ slug: "vogelbeobachtung", status: "DRAFT" });
    await saveCategory(tours.actor, {
      id,
      appliesTo: ["TOUR"],
      names: { en: { name: "Birdwatching", published: true } },
    });
    c = (await listCategoriesForStaff(tours.actor)).find((x) => x.id === id)!;
    expect(Object.keys(c.names)).toEqual(["en"]);

    const p = await makeProduct();
    await db.productCategory.create({ data: { productId: p.id, categoryId: id } });
    await expect(deleteCategory(tours.actor, id)).rejects.toThrow(/use this category/);
    await db.productCategory.deleteMany({ where: { categoryId: id } });
    const marketing = await makeStaff(["marketing_manager"]);
    await expect(deleteCategory(marketing.actor, id)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      saveCategory(marketing.actor, { appliesTo: ["TOUR"], names: { en: { name: "Something" } } }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    await deleteCategory(tours.actor, id);
  });
});

describe("coupons and newsletter", () => {
  it("creates, validates, switches off and deletes coupons with marketing permissions", async () => {
    const { actor } = await makeStaff(["marketing_manager"]);
    const readOnly = await makeStaff(["read_only"]);
    const code = `SPRING${Date.now().toString(36).toUpperCase()}`;
    const base = {
      code,
      type: "PERCENTAGE",
      value: "10",
      startsOn: "",
      endsOn: "",
      maxUses: "",
      maxUsesPerCustomer: "",
      minBookingAmount: "",
      active: true,
    };
    const id = await saveCoupon(actor, null, base);
    await expect(saveCoupon(actor, null, base)).rejects.toThrow(/already uses/);
    await expect(saveCoupon(actor, null, { ...base, code: `${code}X`, value: "150" })).rejects.toThrow();
    await expect(
      saveCoupon(actor, null, { ...base, code: `${code}Y`, startsOn: "2027-02-01", endsOn: "2027-01-01" }),
    ).rejects.toThrow();
    expect((await listCoupons(actor)).find((c) => c.id === id)?.state).toBe("live");
    await setCouponActive(actor, id, false);
    expect((await listCoupons(actor)).find((c) => c.id === id)?.state).toBe("off");
    await expect(saveCoupon(readOnly.actor, null, { ...base, code: `${code}Z` })).rejects.toBeInstanceOf(
      AuthorizationError,
    );
    await expect(exportSubscribersCsv(actor)).rejects.toBeInstanceOf(AuthorizationError);
    await deleteCoupon(actor, id);
    expect((await listCoupons(actor)).some((c) => c.id === id)).toBe(false);
  });
});

describe("system health", () => {
  it("runs real checks for admins only and never shows secrets", async () => {
    const { actor } = await makeStaff(["admin"]);
    const readOnly = await makeStaff(["read_only"]);
    const checks = await systemHealth(actor);
    expect(checks.find((c) => c.name === "Database")?.state).toBe("ok");
    expect(checks.find((c) => c.name === "File storage")?.state).toBe("ok");
    const text = JSON.stringify(checks);
    for (const secret of [
      process.env.BETTER_AUTH_SECRET,
      process.env.SMTP_PASSWORD,
      process.env.PAYPAL_CLIENT_SECRET,
    ])
      if (secret) expect(text).not.toContain(secret);
    await expect(systemHealth(readOnly.actor)).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("destination order", () => {
  it("moves a destination earlier and later, and needs destination:edit", async () => {
    const { actor } = await makeStaff(["admin"]);
    const readOnly = await makeStaff(["read_only"]);
    const order = async () => (await listDestinationsForStaff(actor)).map((d) => d.id);
    const before = await order();
    await moveDestination(actor, before[1]!, "up");
    const after = await order();
    expect(after.slice(0, 2)).toEqual([before[1], before[0]]);
    await moveDestination(actor, after[0]!, "up");
    expect(await order()).toEqual(after);
    await expect(moveDestination(readOnly.actor, before[0]!, "down")).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});

describe("customers, reviews and enquiries", () => {
  it("shows customers and guests to allowed staff and keeps staff notes private", async () => {
    const { userId, email } = await customer("cust");
    const p = await makeProduct();
    await bookingFor(p.id, email, userId);
    const guestEmail = uniqueEmail("guestonly");
    await bookingFor(p.id, guestEmail);
    const support = await makeStaff(["customer_support"]);
    const list = await listCustomers(support.actor, { q: email });
    expect(list.rows).toHaveLength(1);
    expect(list.rows[0]).toMatchObject({ email, bookings: 1 });
    const detail = (await getCustomer(support.actor, userId))!;
    expect(detail.bookings).toHaveLength(1);
    expect(detail.confirmedValue).toBe("100.00");
    expect((await listGuestBookers(support.actor, { q: guestEmail }))[0]).toMatchObject({
      email: guestEmail,
      bookings: 1,
    });
    // Support can read but not write notes; operations can write.
    await expect(saveCustomerNotes(support.actor, userId, "VIP")).rejects.toBeInstanceOf(AuthorizationError);
    const ops = await makeStaff(["operations_manager"]);
    await saveCustomerNotes(ops.actor, userId, "Prefers morning departures.");
    expect((await getCustomer(ops.actor, userId))!.staffNotes).toBe("Prefers morning departures.");
    const finance = await makeStaff(["finance_manager"]);
    await expect(listCustomers(finance.actor)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("moderates reviews and tells the traveller", async () => {
    const { userId, email } = await customer("reviewer");
    const p = await makeProduct();
    const b = await bookingFor(p.id, email, userId);
    const review = await db.review.create({
      data: {
        bookingId: b.id,
        productId: p.id,
        customerId: userId,
        displayName: "Sara",
        rating: 5,
        body: "A wonderful day at sea with a careful crew.",
        locale: "en",
      },
    });
    const tours = await makeStaff(["tour_manager"]);
    expect((await listReviewsForStaff(tours.actor)).rows.map((r) => r.id)).toContain(review.id);
    await expect(moderateReview(tours.actor, review.id, { status: "REJECTED", reason: "" })).rejects.toThrow(
      /why the review is rejected/,
    );
    await moderateReview(tours.actor, review.id, { status: "APPROVED" });
    expect(await db.notification.findFirst({ where: { userId, type: "review.published" } })).not.toBeNull();
    expect((await listReviewsForStaff(tours.actor, { status: "APPROVED" })).rows.map((r) => r.id)).toContain(
      review.id,
    );
    await moderateReview(tours.actor, review.id, { status: "HIDDEN" });
    expect((await db.review.findUniqueOrThrow({ where: { id: review.id } })).status).toBe("HIDDEN");
    const readOnly = await makeStaff(["read_only"]);
    await listReviewsForStaff(readOnly.actor);
    await expect(moderateReview(readOnly.actor, review.id, { status: "APPROVED" })).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });

  it("assigns an enquiry and converts it into a booking", async () => {
    const e = await db.enquiry.create({
      data: {
        type: "TAILOR_MADE",
        name: "Omar",
        email: uniqueEmail("enq"),
        locale: "en",
        consentAt: new Date(),
        subject: "Family trip",
      },
    });
    const ops = await makeStaff(["operations_manager"]);
    const agent = await makeStaff(["sales_agent"]);
    expect((await enquiryHandlers(ops.actor)).map((h) => h.id)).toContain(agent.userId);
    await assignEnquiry(ops.actor, e.id, agent.userId);
    expect((await listEnquiries(agent.actor, { assigned: "me" })).rows.map((r) => r.id)).toEqual([e.id]);
    await expect(assignEnquiry(agent.actor, e.id, null)).rejects.toBeInstanceOf(AuthorizationError);

    const p = await makeProduct();
    const b = await bookingFor(p.id);
    await convertEnquiry(agent.actor, e.id, b.id);
    const after = (await getEnquiry(ops.actor, e.id))!;
    expect(after).toMatchObject({
      status: "CONVERTED",
      converted: { id: b.id },
      assignedName: "Staff Member",
    });
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).enquiryId).toBe(e.id);
    await expect(convertEnquiry(agent.actor, e.id, b.id)).rejects.toThrow(/already led to a booking/);
    const finance = await makeStaff(["finance_manager"]);
    const e2 = await db.enquiry.create({
      data: { type: "CONTACT", name: "Ana", email: uniqueEmail("enq"), locale: "es", consentAt: new Date() },
    });
    await expect(convertEnquiry(finance.actor, e2.id, b.id)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(listEnquiries(finance.actor)).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("settings, roles and reports", () => {
  it("saves company details shown on the website and booking times, for settings:manage only", async () => {
    const admin = await makeStaff(["admin"]);
    const before = await readGeneralSettings(admin.actor);
    await expect(
      saveGeneralSettings(admin.actor, {
        ...before,
        social: [{ platform: "instagram", url: "http://insecure.example", enabled: true }],
      }),
    ).rejects.toThrow();
    await saveGeneralSettings(admin.actor, {
      ...before,
      company: { ...before.company, legalName: "Egypt Nilevia Travel LLC", whatsapp: "+20 100 123 4567" },
      enquiryEmail: "Team@Example.com",
      requestHoldHours: 36,
      social: [{ platform: "instagram", url: "https://instagram.com/example", enabled: true }],
    });
    const company = await readCompany("en");
    expect(company).toMatchObject({ legalName: "Egypt Nilevia Travel LLC", whatsapp: "+20 100 123 4567" });
    expect(company.social).toEqual([{ platform: "instagram", url: "https://instagram.com/example" }]);
    expect((await getBookingSettings()).requestHoldHours).toBe(36);
    expect((await readGeneralSettings(admin.actor)).enquiryEmail).toBe("team@example.com");
    // Put the defaults back for other tests.
    await saveGeneralSettings(admin.actor, before);
    expect((await getBookingSettings()).requestHoldHours).toBe(before.requestHoldHours);

    const ops = await makeStaff(["operations_manager"]);
    await expect(readGeneralSettings(ops.actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(saveGeneralSettings(ops.actor, before)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("manages roles without privilege escalation", async () => {
    const admin = await makeStaff(["admin"]);
    const roles = await listRolesForStaff(admin.actor);
    expect(roles.find((r) => r.key === "super_admin")).toMatchObject({ fixed: true, editable: false });
    expect(roles.find((r) => r.key === "tour_manager")).toMatchObject({ editable: true });
    // Admins lack security:manage, so they cannot create a role with it or edit the Super Administrator.
    await expect(
      createRole(admin.actor, { name: "Security desk", permissions: ["security:manage"] }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    const { id } = await createRole(admin.actor, {
      name: "Guide coordinator",
      permissions: ["dashboard:view", "booking:view", "availability:view"],
    });
    const guide = await makeStaff(["read_only"]);
    await setStaffRoles(admin.actor, guide.userId, [id]);
    const actor = (await loadStaffActor(guide.userId))!;
    expect([...actor.permissions].sort()).toEqual(["availability:view", "booking:view", "dashboard:view"]);
    await expect(deleteRole(admin.actor, id)).rejects.toThrow(/hold this role/);
    await updateRolePermissions(admin.actor, id, ["dashboard:view"]);
    expect([...(await loadStaffActor(guide.userId))!.permissions]).toEqual(["dashboard:view"]);
    await setStaffRoles(admin.actor, guide.userId, [roles.find((r) => r.key === "read_only")!.id]);
    await deleteRole(admin.actor, id);
    const tourRole = roles.find((r) => r.key === "tour_manager")!;
    await expect(deleteRole(admin.actor, tourRole.id)).rejects.toThrow(/Built-in roles/);
    const tours = await makeStaff(["tour_manager"]);
    await expect(listRolesForStaff(tours.actor)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("reports bookings and value from real rows, with export for report:export only", async () => {
    const p = await makeProduct();
    const b1 = await bookingFor(p.id);
    const b2 = await bookingFor(p.id);
    await db.booking.update({ where: { id: b2.id }, data: { status: "CANCELLED" } });
    const ops = await makeStaff(["operations_manager"]);
    const period = readPeriod({});
    const r = await bookingReport(ops.actor, period, "product", "booked");
    const row = r.rows.find((x) => x.key === p.id)!;
    expect(row).toMatchObject({ bookings: 2, travellers: 4, cancelled: 1, value: b1.total.toFixed(2) });
    const byDay = await bookingReport(ops.actor, period, "day", "booked");
    expect(byDay.rows.at(-1)?.key).toBe(cairoDate(new Date()));
    const csv = await bookingReportCsv(ops.actor, period, "source", "booked");
    expect(csv.split("\r\n")[0]).toBe("Source,Bookings,Travellers,Cancelled,Booking value (USD)");
    const m = await overviewMetrics(ops.actor, period);
    expect(m.bookings!.made).toBeGreaterThanOrEqual(2);
    expect(m.value).toBeDefined();
    // Booking managers see booking counts but not money figures; support sees no reports.
    const bm = await makeStaff(["booking_manager"]);
    const limited = await overviewMetrics(bm.actor, period);
    expect(limited.bookings).toBeDefined();
    expect(limited.value).toBeUndefined();
    const support = await makeStaff(["customer_support"]);
    await expect(bookingReport(support.actor, period, "product", "booked")).rejects.toBeInstanceOf(
      AuthorizationError,
    );
    const accountant = await makeStaff(["accountant"]);
    await expect(bookingReportCsv(accountant.actor, period, "product", "booked")).rejects.toBeInstanceOf(
      AuthorizationError,
    );
    expect(readPeriod({ from: "2027-05-10", to: "2027-05-01" })).toEqual({
      from: "2027-05-01",
      to: "2027-05-10",
    });
  });
});

import sharp from "sharp";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { generateDepartures, listAvailability } from "@/server/modules/booking";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import {
  addBlackout,
  deleteRule,
  listDepartures,
  removeBlackout,
  saveRule,
  updateDeparture,
} from "@/server/modules/catalog-admin/availability";
import { EditError } from "@/server/modules/catalog-admin/errors";
import {
  archiveProduct,
  createProduct,
  duplicateProduct,
  moveFeaturedProduct,
  setProductFeatured,
  getProductForEdit,
  listProductsForStaff,
  publishProblems,
  saveItinerary,
  saveOptions,
  savePhotos,
  savePickupPoints,
  savePrices,
  saveProductTranslation,
  setProductStatus,
  updateProductSettings,
} from "@/server/modules/catalog-admin/products";
import {
  deleteMedia,
  listMedia,
  MediaError,
  updateMediaAlt,
  uploadImage,
} from "@/server/modules/media/library";
import { readStoredFile } from "@/server/modules/media/storage";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";
import { makeProduct } from "../support/booking-fixtures";

beforeEach(async () => {
  await resetDatabaseRows();
});

let colour = 0;
/** A real JPEG, different every call so the checksum de-duplication does not merge them. */
async function jpeg(width = 800, height = 600) {
  colour = (colour + 37) % 255;
  return sharp({ create: { width, height, channels: 3, background: { r: colour, g: 120, b: 200 } } })
    .jpeg()
    .toBuffer();
}

async function hurghada() {
  return (await db.destination.findFirstOrThrow({ where: { key: "hurghada" } })).id;
}

const TEXT = {
  title: "Giftun Island snorkelling",
  slug: "",
  summary: "A day on the Red Sea with two snorkelling stops and lunch on board.",
  description: "## The day\nWe sail at nine.\n\n- Two reefs\n- Lunch on board",
  included: "Hotel pickup\nLunch\n- Snorkel gear",
  excluded: "Drinks",
  importantInfo: "",
  requirements: "",
  meetingInfo: "",
  cancellationPolicy: "Free cancellation up to 24 hours before.",
  seoTitle: "",
  seoDescription: "",
};

describe("product editor", () => {
  it("creates a draft, edits every section and publishes it once nothing is missing", async () => {
    const { actor } = await makeStaff(["tour_manager"]);
    const dest = await hurghada();
    const { id } = await createProduct(actor, {
      type: "EXCURSION",
      primaryDestinationId: dest,
      title: "Giftun Island snorkelling",
    });
    let p = (await getProductForEdit(actor, id))!;
    expect(p.status).toBe("DRAFT");
    expect(p.code).toMatch(/^EXC-HUR-\d{3}$/);
    expect(publishProblems(p)).toEqual([
      "Publish the texts in at least one language.",
      "Choose a cover photo.",
      "Add a price.",
      "Enter the duration.",
    ]);

    await updateProductSettings(actor, id, {
      type: "EXCURSION",
      bookingMode: "INSTANT",
      primaryDestinationId: dest,
      destinationIds: [],
      categoryIds: [],
      durationMinutes: "480",
      durationDays: "",
      pricingModel: "PER_PERSON",
      minParticipants: "1",
      maxParticipants: "20",
      minAge: "",
      childAgeMin: "3",
      childAgeMax: "11",
      cutoffHours: "24",
      depositType: "",
      depositValue: "",
      isFeatured: false,
    });
    await saveProductTranslation(actor, id, "en", { ...TEXT, status: "PUBLISHED" });
    await saveProductTranslation(actor, id, "de", {
      ...TEXT,
      title: "Schnorcheln auf Giftun",
      status: "DRAFT",
    });
    await savePrices(actor, id, [
      {
        label: "",
        paxType: "ADULT",
        amount: "45",
        minGroupSize: "",
        maxGroupSize: "",
        validFrom: "",
        validTo: "",
        priority: 0,
      },
      {
        label: "",
        paxType: "CHILD",
        amount: "22.50",
        minGroupSize: "",
        maxGroupSize: "",
        validFrom: "",
        validTo: "",
        priority: 0,
      },
    ]);
    await saveItinerary(actor, id, "en", [
      { dayNumber: "", startTime: "08:30", title: "Hotel pickup", text: "" },
      { dayNumber: "", startTime: "10:00", title: "First reef", text: "An hour in the water." },
    ]);
    await saveItinerary(actor, id, "de", [
      { dayNumber: "", startTime: "08:30", title: "Abholung", text: "" },
      { dayNumber: "", startTime: "10:00", title: "Erstes Riff", text: "" },
    ]);
    await saveOptions(actor, id, "en", [
      {
        pricingModel: "PER_PERSON",
        amount: "15",
        name: "Underwater photos",
        required: false,
        active: true,
        maxQuantity: "",
      },
    ]);
    await savePickupPoints(actor, id, [
      {
        name: "Marina",
        type: "meeting_point",
        destinationId: dest,
        pickupTimeOffsetMin: "-15",
        extraFee: "",
      },
    ]);

    p = (await getProductForEdit(actor, id))!;
    expect(publishProblems(p)).toEqual([
      "Choose a cover photo.",
      "Instant booking needs availability: add an active availability rule, or switch to booking on request.",
    ]);
    // Texts round-trip through rich text and lists.
    expect(p.translations.en?.description).toBe(
      "## The day\n\nWe sail at nine.\n\n- Two reefs\n- Lunch on board",
    );
    expect(p.translations.en?.included).toBe("Hotel pickup\nLunch\nSnorkel gear");
    expect(p.translations.en?.slug).toBe("giftun-island-snorkelling");
    // Saving German stops kept the English texts.
    expect(p.itinerary.map((s) => [s.startTime, s.translations.en?.title, s.translations.de?.title])).toEqual(
      [
        ["08:30", "Hotel pickup", "Abholung"],
        ["10:00", "First reef", "Erstes Riff"],
      ],
    );
    expect(p.priceTiers.map((t) => t.amount)).toEqual(["45.00", "22.50"]);

    const media = await makeStaff(["content_manager"]);
    const img = await uploadImage(media.actor, { name: "Giftun Reef.JPG", bytes: await jpeg() });
    await savePhotos(actor, id, { coverId: img.id, galleryIds: [img.id] });
    await saveRule(actor, id, {
      kind: "WEEKLY",
      daysOfWeek: [1, 3, 5],
      startTimes: ["08:30"],
      capacity: "14",
    });

    p = (await getProductForEdit(actor, id))!;
    expect(p.gallery).toEqual([]); // the cover is not repeated in the gallery
    expect(publishProblems(p)).toEqual([]);
    await setProductStatus(actor, id, "PUBLISHED");
    const from = addDays(cairoDate(new Date()), 3);
    const avail = await listAvailability("en", id, from, addDays(from, 14));
    expect(avail?.departures.length).toBeGreaterThan(3);
    expect(avail?.departures.every((d) => d.time === "08:30")).toBe(true);

    // German is a draft, so it is not public; English is.
    const list = await listProductsForStaff(actor, { q: "giftun" });
    expect(list.rows[0]).toMatchObject({ id, status: "PUBLISHED", languages: ["en"], adultPrice: "45.00" });
  });

  it("checks permissions: viewers cannot edit, editors cannot publish, archiving needs product:delete", async () => {
    const support = await makeStaff(["customer_support"]);
    const readOnly = await makeStaff(["read_only"]);
    const content = await makeStaff(["content_manager"]);
    const p = await makeProduct();
    await expect(listProductsForStaff(support.actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      createProduct(content.actor, { type: "TOUR", primaryDestinationId: await hurghada(), title: "Nope" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    expect(await getProductForEdit(readOnly.actor, p.id)).not.toBeNull();
    await expect(savePrices(readOnly.actor, p.id, [])).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      saveRule(readOnly.actor, p.id, { kind: "WEEKLY", daysOfWeek: [1], startTimes: ["08:00"], capacity: 5 }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    await expect(archiveProduct(readOnly.actor, p.id)).rejects.toBeInstanceOf(AuthorizationError);

    const ops = await makeStaff(["operations_manager"]);
    // Operations can manage availability but not product texts.
    await saveRule(ops.actor, p.id, { kind: "WEEKLY", daysOfWeek: [2], startTimes: ["09:00"], capacity: 5 });
    await expect(
      saveProductTranslation(ops.actor, p.id, "en", { ...TEXT, status: "DRAFT" }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    // An editor without publish rights cannot change texts that are already live.
    const editorRole = await db.role.create({
      data: {
        key: `editor-${Date.now()}`,
        name: "Editor",
        isSystem: false,
        permissions: { create: [{ permission: "product:view" }, { permission: "product:edit" }] },
      },
    });
    const editor = await makeStaff([editorRole.key]);
    await expect(
      saveProductTranslation(editor.actor, p.id, "en", { ...TEXT, status: "DRAFT" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    await saveProductTranslation(editor.actor, p.id, "it", {
      ...TEXT,
      title: "Snorkeling a Giftun",
      status: "DRAFT",
    });
    await expect(
      saveProductTranslation(editor.actor, p.id, "it", { ...TEXT, status: "PUBLISHED" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    await expect(setProductStatus(editor.actor, p.id, "UNPUBLISHED")).rejects.toBeInstanceOf(
      AuthorizationError,
    );

    const admin = await makeStaff(["admin"]);
    await archiveProduct(admin.actor, p.id);
    expect(await getProductForEdit(admin.actor, p.id)).toBeNull();
    const audits = await db.auditLog.findMany({ where: { entityId: p.id }, select: { action: true } });
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(["availability.rule.create", "product.translation", "product.archive"]),
    );
  });

  it("validates prices, texts and pickups", async () => {
    const { actor } = await makeStaff(["tour_manager"]);
    const p = await makeProduct();
    const seasonOnly = {
      label: "",
      paxType: "ADULT",
      amount: "60",
      minGroupSize: "",
      maxGroupSize: "",
      validFrom: "2027-06-01",
      validTo: "2027-08-31",
      priority: 1,
    };
    await expect(savePrices(actor, p.id, [seasonOnly])).rejects.toThrow(/adult price that applies all year/);
    await expect(
      savePrices(actor, p.id, [{ ...seasonOnly, validFrom: "2027-09-01", validTo: "2027-08-01" }]),
    ).rejects.toThrow();
    await expect(savePrices(actor, p.id, [{ ...seasonOnly, amount: "12.345" }])).rejects.toThrow();

    const group = await makeProduct({ pricingModel: "PER_GROUP" });
    await expect(
      savePrices(actor, group.id, [{ ...seasonOnly, validFrom: "", validTo: "" }]),
    ).rejects.toThrow(/leave the traveller type empty/);
    await savePrices(actor, group.id, [{ ...seasonOnly, paxType: "", validFrom: "", validTo: "" }]);

    await expect(
      saveProductTranslation(actor, p.id, "en", { ...TEXT, summary: "", status: "PUBLISHED" }),
    ).rejects.toThrow(/summary and a description/);
    await expect(
      saveProductTranslation(actor, p.id, "en", { ...TEXT, slug: "Not a slug!", status: "DRAFT" }),
    ).rejects.toBeInstanceOf(EditError);
    const other = await makeProduct();
    const taken = (
      await db.productTranslation.findFirstOrThrow({ where: { productId: other.id, locale: "en" } })
    ).slug;
    await expect(
      saveProductTranslation(actor, p.id, "en", { ...TEXT, slug: taken, status: "DRAFT" }),
    ).rejects.toThrow(/already used in this language\. A free one is "[^"]+-2"/);
    await expect(saveProductTranslation(actor, p.id, "xx", { ...TEXT, status: "DRAFT" })).rejects.toThrow(
      /Unknown language/,
    );

    // A pickup point that a booking uses cannot be removed.
    await savePickupPoints(actor, p.id, [
      {
        name: "Hotel A",
        type: "hotel",
        destinationId: await hurghada(),
        pickupTimeOffsetMin: "",
        extraFee: "5",
      },
    ]);
    const point = await db.pickupPoint.findFirstOrThrow({ where: { productId: p.id } });
    expect(point.extraFee?.toFixed(2)).toBe("5.00");
    await generateDepartures({ productId: p.id });
    const dep = await db.departure.findFirstOrThrow({ where: { productId: p.id } });
    await db.booking.create({
      data: {
        reference: `NLV-T${Date.now().toString(36).toUpperCase()}`,
        productId: p.id,
        departureId: dep.id,
        travelDate: dep.startsAt,
        status: "PENDING",
        seats: 1,
        contactName: "Test",
        contactEmail: "pickup@example.com",
        locale: "en",
        currency: "USD",
        subtotal: "50.00",
        total: "50.00",
        pickupPointId: point.id,
        productSnapshot: {},
      },
    });
    await expect(savePickupPoints(actor, p.id, [])).rejects.toThrow(/used by bookings/);
    await savePickupPoints(actor, p.id, [
      {
        id: point.id,
        name: "Hotel A (renamed)",
        type: "hotel",
        destinationId: await hurghada(),
        pickupTimeOffsetMin: "",
        extraFee: "",
      },
    ]);
    // …and the product cannot be archived while that booking is upcoming.
    const admin = await makeStaff(["admin"]);
    await expect(archiveProduct(admin.actor, p.id)).rejects.toThrow(/upcoming booking/);
  });
});

describe("product list actions", () => {
  it("duplicates as a draft copy, features and reorders, with permissions", async () => {
    const { actor } = await makeStaff(["tour_manager"]);
    const readOnly = await makeStaff(["read_only"]);
    const a = await makeProduct();
    const b = await makeProduct();
    await db.product.update({ where: { id: a.id }, data: { status: "PUBLISHED" } });

    const copy = await duplicateProduct(actor, a.id);
    const c = await db.product.findUniqueOrThrow({
      where: { id: copy.id },
      include: { translations: true, priceTiers: true },
    });
    const src = await db.product.findUniqueOrThrow({
      where: { id: a.id },
      include: { translations: true, priceTiers: true },
    });
    expect(c.status).toBe("DRAFT");
    expect(c.code).toBe(`${src.code}-COPY`);
    expect(c.priceTiers.length).toBe(src.priceTiers.length);
    expect(c.translations.every((t) => t.status === "DRAFT" && t.slug.endsWith("-copy"))).toBe(true);
    expect((await duplicateProduct(actor, a.id)).id).not.toBe(copy.id);

    await setProductFeatured(actor, a.id, true);
    await setProductFeatured(actor, b.id, true);
    const order = async () => (await listProductsForStaff(actor, { featured: true })).rows.map((r) => r.id);
    expect(await order()).toEqual([a.id, b.id]);
    await moveFeaturedProduct(actor, b.id, "up");
    expect(await order()).toEqual([b.id, a.id]);
    await setProductFeatured(actor, b.id, false);
    expect(await order()).toEqual([a.id]);

    await expect(duplicateProduct(readOnly.actor, a.id)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(setProductFeatured(readOnly.actor, a.id, false)).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("availability editing", () => {
  it("adds and removes rules, closes dates and protects taken places", async () => {
    const { actor } = await makeStaff(["operations_manager"]);
    const p = await makeProduct({ rule: false, capacity: 10 });
    const from = addDays(cairoDate(new Date()), 2);
    await expect(
      saveRule(actor, p.id, { kind: "WEEKLY", daysOfWeek: [], startTimes: ["08:00"], capacity: 5 }),
    ).rejects.toThrow(/weekday/);
    await expect(
      saveRule(actor, p.id, {
        kind: "DATE_RANGE",
        dateFrom: "2027-05-10",
        dateTo: "2027-05-01",
        startTimes: ["08:00"],
        capacity: 5,
      }),
    ).rejects.toThrow();

    const r = await saveRule(actor, p.id, {
      kind: "SPECIFIC_DATES",
      specificDates: [from, addDays(from, 1)],
      startTimes: ["07:00", "13:00"],
      capacity: 6,
    });
    expect(r.created).toBe(4);
    const deps = await listDepartures(actor, { from, days: 3, productId: p.id });
    expect(deps.rows.map((d) => `${d.date} ${d.time} ${d.capacity}`)).toEqual([
      `${from} 07:00 6`,
      `${from} 13:00 6`,
      `${addDays(from, 1)} 07:00 6`,
      `${addDays(from, 1)} 13:00 6`,
    ]);

    // Take two places on the first departure, then try to squeeze capacity below that.
    const first = deps.rows[0];
    await db.departure.update({ where: { id: first.id }, data: { seatsReserved: 2 } });
    await expect(updateDeparture(actor, first.id, { capacity: 1, status: "OPEN", note: "" })).rejects.toThrow(
      /2 place/,
    );
    await updateDeparture(actor, first.id, { capacity: 3, status: "OPEN", note: "Small boat" });
    const changed = await db.departure.findUniqueOrThrow({ where: { id: first.id } });
    expect(changed).toMatchObject({ capacity: 3, isOverride: true, note: "Small boat" });

    // Rule changes leave the override alone.
    const rule = await db.availabilityRule.findFirstOrThrow({ where: { productId: p.id } });
    await saveRule(actor, p.id, {
      id: rule.id,
      kind: "SPECIFIC_DATES",
      specificDates: [from, addDays(from, 1)],
      startTimes: ["07:00", "13:00"],
      capacity: 9,
    });
    expect((await db.departure.findUniqueOrThrow({ where: { id: first.id } })).capacity).toBe(3);
    expect((await db.departure.findUniqueOrThrow({ where: { id: deps.rows[1].id } })).capacity).toBe(9);

    // A closed date hides that day's departures from travellers.
    await addBlackout(actor, p.id, { date: addDays(from, 1), reason: "Boat service" });
    await expect(addBlackout(actor, p.id, { date: addDays(from, 1), reason: "" })).rejects.toThrow(
      /already closed/,
    );
    await expect(
      addBlackout(actor, p.id, { date: addDays(cairoDate(new Date()), -1), reason: "" }),
    ).rejects.toThrow(/today or a later/);
    const pub = await listAvailability("en", p.id, from, addDays(from, 2));
    expect(pub?.departures.every((d) => d.date === from)).toBe(true);
    const b = await db.blackoutDate.findFirstOrThrow({ where: { productId: p.id } });
    await removeBlackout(actor, b.id);

    // Removing the rule deletes unbooked departures and closes the booked one.
    await deleteRule(actor, p.id, rule.id);
    const left = await db.departure.findMany({ where: { productId: p.id } });
    expect(left.map((d) => d.id)).toEqual([first.id]);

    const finance = await makeStaff(["finance_manager"]);
    await expect(listDepartures(finance.actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      updateDeparture(finance.actor, first.id, { capacity: 5, status: "OPEN" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("media library", () => {
  it("converts real images to WebP sizes, refuses fakes and small images, and protects used photos", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const bytes = await jpeg(2000, 1200);
    const up = await uploadImage(actor, { name: "Karnak Temple at Dawn.jpg", bytes }, "Columns of Karnak");
    expect(up.duplicate).toBe(false);
    expect(up.url).toMatch(/^\/media\/images\/[a-z0-9]+\/karnak-temple-at-dawn\.webp$/);
    const stored = await readStoredFile(up.url.replace(/^\/media\//, ""));
    expect((await sharp(stored!).metadata()).format).toBe("webp");
    const asset = await db.mediaAsset.findUniqueOrThrow({
      where: { id: up.id },
      include: { variants: true },
    });
    expect(asset.variants.map((v) => v.width).sort((a, b) => a - b)).toEqual([480, 768, 960, 1600]);
    expect(asset.width).toBe(2000);

    expect((await uploadImage(actor, { name: "again.jpg", bytes })).duplicate).toBe(true);
    await expect(
      uploadImage(actor, { name: "x.jpg", bytes: Buffer.from("<script>alert(1)</script>") }),
    ).rejects.toMatchObject({ code: "notImage" });
    await expect(uploadImage(actor, { name: "tiny.jpg", bytes: await jpeg(100, 100) })).rejects.toMatchObject(
      { code: "tooSmall" },
    );
    const big = Buffer.alloc(3 * 1024 * 1024, 1);
    await expect(uploadImage(actor, { name: "big.jpg", bytes: big })).rejects.toMatchObject({
      code: "tooLarge",
    });

    await updateMediaAlt(actor, up.id, { en: "Columns of Karnak at dawn", ar: "أعمدة الكرنك عند الفجر" });
    const list = await listMedia(actor, { q: "Karnak" });
    expect(list.rows[0]).toMatchObject({ id: up.id, uses: 0 });
    expect(list.rows[0].alt.ar).toBe("أعمدة الكرنك عند الفجر");

    const p = await makeProduct();
    const tours = await makeStaff(["tour_manager"]);
    await savePhotos(tours.actor, p.id, { coverId: up.id, galleryIds: [] });
    await expect(deleteMedia(actor, up.id)).rejects.toBeInstanceOf(MediaError);
    await savePhotos(tours.actor, p.id, { coverId: null, galleryIds: [] });
    await deleteMedia(actor, up.id);
    expect(await readStoredFile(up.url.replace(/^\/media\//, ""))).toBeNull();

    // Tour managers may upload but not delete; finance may not even look.
    await expect(deleteMedia(tours.actor, "x")).rejects.toBeInstanceOf(AuthorizationError);
    const finance = await makeStaff(["finance_manager"]);
    await expect(listMedia(finance.actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(uploadImage(finance.actor, { name: "a.jpg", bytes: await jpeg() })).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});

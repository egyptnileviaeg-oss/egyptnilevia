import { config } from "dotenv";
import { db } from "@/server/db";
import { createBooking, generateDepartures } from "@/server/modules/booking";
import { addDays, cairoDate } from "@/server/modules/booking/time";

config({ path: ".env.local" });
config();

/**
 * Booking test products for the E2E run on the local database (run from the Playwright global setup).
 * They are test data only: real products are written by staff from the owner's facts (D-032).
 * Also leaves one booking request waiting, so the staff test has something to confirm.
 */
const PRODUCTS = [
  { code: "E2E-INSTANT", mode: "INSTANT" as const, slug: "e2e-instant-boat-trip", rule: true },
  { code: "E2E-REQUEST", mode: "ON_REQUEST" as const, slug: "e2e-request-desert-trip", rule: false },
];

async function main() {
  const dest = await db.destination.findFirstOrThrow({ where: { key: "hurghada" } });
  const ids: Record<string, string> = {};
  for (const p of PRODUCTS) {
    const existing = await db.product.findUnique({ where: { code: p.code } });
    if (existing) {
      ids[p.code] = existing.id;
      continue;
    }
    const created = await db.product.create({
      data: {
        code: p.code,
        type: "EXCURSION",
        bookingMode: p.mode,
        primaryDestinationId: dest.id,
        durationMinutes: 420,
        cutoffHours: 24,
        maxParticipants: 12,
        status: "PUBLISHED",
        publishedAt: new Date(),
        translations: {
          create: ["en", "ar"].map((locale) => ({
            locale,
            title: `E2E ${p.mode === "INSTANT" ? "boat trip" : "desert trip"} (${locale})`,
            slug: `${p.slug}-${locale}`,
            summary: "Automated test product.",
            status: "PUBLISHED" as const,
          })),
        },
        priceTiers: {
          create: [
            { paxType: "ADULT", amount: "45.00" },
            { paxType: "CHILD", amount: "22.50" },
          ],
        },
        options: {
          create: [
            {
              pricingModel: "PER_PERSON",
              amount: "12.00",
              translations: { en: { name: "Lunch on board" }, ar: { name: "غداء على المركب" } },
            },
            {
              pricingModel: "PER_PERSON",
              amount: "5.00",
              required: true,
              translations: { en: { name: "Marine park fee" }, ar: { name: "رسوم المحمية البحرية" } },
            },
          ],
        },
        pickupPoints: { create: [{ destinationId: dest.id, name: "E2E Marina", type: "meeting_point" }] },
      },
    });
    if (p.rule) {
      await db.availabilityRule.create({
        data: {
          productId: created.id,
          kind: "WEEKLY",
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          startTimes: ["08:00", "13:00"],
          capacity: 40,
        },
      });
    }
    ids[p.code] = created.id;
  }
  await generateDepartures({ productId: ids["E2E-INSTANT"] });

  const pending = await db.booking.count({ where: { productId: ids["E2E-REQUEST"], status: "PENDING" } });
  if (pending === 0) {
    const r = await createBooking(
      "en",
      {
        productId: ids["E2E-REQUEST"],
        date: addDays(cairoDate(new Date()), 30),
        pax: { ADULT: 2, CHILD: 0, INFANT: 0 },
        contact: { name: "Request Fixture", email: "request.fixture@example.com", phone: "+20 100 000 0000" },
        travellers: [
          { fullName: "Request Fixture", paxType: "ADULT" },
          { fullName: "Second Traveller", paxType: "ADULT" },
        ],
        acceptTerms: true,
      },
      { headers: new Headers({ "x-forwarded-for": "198.18.0.1" }) },
    );
    if (!r.ok) throw new Error(`fixture booking failed: ${r.error}`);
  }
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

import { randomUUID } from "node:crypto";
import { db } from "@/server/db";

/**
 * Test products for the booking engine. They exist only in the test database: the real catalogue is
 * written by staff from facts the owner confirms (D-032).
 */
export async function makeProduct(
  over: {
    bookingMode?: "INSTANT" | "ON_REQUEST";
    pricingModel?: "PER_PERSON" | "PER_GROUP" | "PRIVATE_FLAT";
    capacity?: number;
    rule?: boolean;
    cutoffHours?: number;
    maxParticipants?: number | null;
    locales?: string[];
    slugPrefix?: string;
  } = {},
) {
  const suffix = randomUUID().slice(0, 8);
  const destination = await db.destination.findFirstOrThrow({ where: { key: "hurghada" } });
  const locales = over.locales ?? ["en"];
  const product = await db.product.create({
    data: {
      code: `TEST-${suffix}`.toUpperCase(),
      type: "EXCURSION",
      bookingMode: over.bookingMode ?? "INSTANT",
      pricingModel: over.pricingModel ?? "PER_PERSON",
      primaryDestinationId: destination.id,
      durationMinutes: 480,
      cutoffHours: over.cutoffHours ?? 24,
      maxParticipants: over.maxParticipants === undefined ? 20 : over.maxParticipants,
      status: "PUBLISHED",
      publishedAt: new Date(),
      translations: {
        create: locales.map((locale) => ({
          locale,
          title: `Test excursion ${suffix} (${locale})`,
          slug: `${over.slugPrefix ?? "test-excursion"}-${suffix}-${locale}`,
          summary: "A test excursion used only by automated tests.",
          status: "PUBLISHED" as const,
        })),
      },
      priceTiers: {
        create: [
          { paxType: "ADULT", amount: "50.00" },
          { paxType: "CHILD", amount: "25.00" },
        ],
      },
    },
  });
  if (over.rule !== false) {
    await db.availabilityRule.create({
      data: {
        productId: product.id,
        kind: "WEEKLY",
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTimes: ["08:00"],
        capacity: over.capacity ?? 10,
      },
    });
  }
  return { ...product, slug: (l = locales[0]) => `${over.slugPrefix ?? "test-excursion"}-${suffix}-${l}` };
}

export const contact = (email: string) => ({
  name: "Lena Fischer",
  email,
  phone: "+49 30 1234567",
  country: "DE",
});

export const travellers = (adults: number, children = 0, infants = 0) => [
  ...Array.from({ length: adults }, (_, i) => ({
    fullName: `Adult Traveller ${i + 1}`,
    paxType: "ADULT" as const,
  })),
  ...Array.from({ length: children }, (_, i) => ({
    fullName: `Child Traveller ${i + 1}`,
    paxType: "CHILD" as const,
  })),
  ...Array.from({ length: infants }, (_, i) => ({
    fullName: `Infant Traveller ${i + 1}`,
    paxType: "INFANT" as const,
  })),
];

export async function setSetting(key: string, value: unknown) {
  await db.companySetting.upsert({
    where: { key },
    create: { key, value: value as object },
    update: { value: value as object },
  });
}

export async function clearSetting(key: string) {
  await db.companySetting.deleteMany({ where: { key } });
}

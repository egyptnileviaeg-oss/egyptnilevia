import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { consumeRateLimit } from "@/server/modules/security/rate-limit";
import { resetDatabaseRows } from "../support/auth-helpers";

describe("database guarantees", () => {
  beforeEach(resetDatabaseRows);

  it("rejects overbooking at the database level (CHECK constraint)", async () => {
    const dest = await db.destination.findUniqueOrThrow({ where: { key: "hurghada" } });
    const product = await db.product.create({
      data: { code: `TST-${Date.now()}`, type: "EXCURSION", primaryDestinationId: dest.id },
    });
    const departure = await db.departure.create({
      data: { productId: product.id, startsAt: new Date("2027-01-10T06:00:00Z"), capacity: 10 },
    });
    // The conditional update Phase 4 uses: succeeds while seats remain…
    const ok =
      await db.$executeRaw`UPDATE departure SET seatsReserved = seatsReserved + 8 WHERE id = ${departure.id}`;
    expect(ok).toBe(1);
    // …and the database refuses anything that would exceed capacity, even from a buggy caller.
    await expect(
      db.$executeRaw`UPDATE departure SET seatsReserved = seatsReserved + 3 WHERE id = ${departure.id}`,
    ).rejects.toThrow(/departure_seats_check|CONSTRAINT/i);
    expect((await db.departure.findUniqueOrThrow({ where: { id: departure.id } })).seatsReserved).toBe(8);
    await db.departure.delete({ where: { id: departure.id } });
    await db.product.delete({ where: { id: product.id } });
  });

  it("stores money as exact decimals", async () => {
    const dest = await db.destination.findUniqueOrThrow({ where: { key: "luxor" } });
    const product = await db.product.create({
      data: {
        code: `DEC-${Date.now()}`,
        type: "TOUR",
        primaryDestinationId: dest.id,
        priceTiers: { create: { amount: "0.10", paxType: "ADULT" } },
      },
      include: { priceTiers: true },
    });
    expect(product.priceTiers[0].amount.toString()).toBe("0.1");
    expect(product.priceTiers[0].amount.plus("0.20").toString()).toBe("0.3"); // not 0.30000000000000004
    expect(product.baseCurrency).toBe("USD");
    await db.product.delete({ where: { id: product.id } });
  });

  it("seeds reference data in all 7 languages and USD only", async () => {
    expect(await db.locale.count()).toBe(7);
    expect((await db.currency.findMany()).map((c) => c.code)).toEqual(["USD"]);
    const cairo = await db.destination.findUniqueOrThrow({
      where: { key: "cairo" },
      include: { translations: true },
    });
    expect(cairo.translations).toHaveLength(7);
    expect(cairo.translations.find((t) => t.locale === "ar")?.name).toBe("القاهرة");
    expect(await db.paymentMethod.count({ where: { enabled: true } })).toBe(0);
    const header = await db.navigationMenu.findUniqueOrThrow({
      where: { key: "header" },
      include: { items: true },
    });
    expect(header.items).toHaveLength(8);
  });

  it("rate-limits with an atomic fixed window", async () => {
    const rule = { limit: 3, windowSeconds: 60 };
    const results = await Promise.all(Array.from({ length: 6 }, () => consumeRateLimit("test:ip:1", rule)));
    expect(results.filter(Boolean)).toHaveLength(3);
    await db.rateLimitBucket.update({
      where: { key: "test:ip:1" },
      data: { resetAt: new Date(Date.now() - 1000) },
    });
    expect(await consumeRateLimit("test:ip:1", rule)).toBe(true);
  });
});

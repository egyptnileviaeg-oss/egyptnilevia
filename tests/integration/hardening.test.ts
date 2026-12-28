import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { POST as mcp } from "@/app/api/mcp/route";
import { GET as media } from "@/app/media/[...key]/route";
import { db } from "@/server/db";
import { savePageHeroes } from "@/server/modules/cms/page-heroes";
import { deleteMedia, uploadImage } from "@/server/modules/media/library";
import { removeFile, statStoredFile } from "@/server/modules/media/storage";
import { trashMedia } from "@/server/modules/media/manage";
import { detailExists, matchDetailRoute } from "@/server/modules/public/exists";
import { trackBooking } from "@/server/modules/public/forms";
import { readProduct } from "@/server/modules/public/queries";
import { clearExpiredRateLimits, consumeRateLimit } from "@/server/modules/security/rate-limit";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";
import { makeProduct } from "../support/booking-fixtures";

beforeEach(async () => {
  await resetDatabaseRows();
  await db.rateLimitBucket.deleteMany();
});

describe("visitor address", () => {
  afterEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
    vi.resetModules();
  });
  const read = async (hops: string | undefined, chain: string) => {
    if (hops) process.env.TRUSTED_PROXY_HOPS = hops;
    vi.resetModules();
    const { clientIp } = await import("@/server/modules/security/request");
    return clientIp(new Headers({ "x-forwarded-for": chain }));
  };
  it("ignores addresses a visitor made up once the number of proxies is known", async () => {
    expect(await read("1", "1.1.1.1, 203.0.113.9")).toBe("203.0.113.9");
    expect(await read("2", "1.1.1.1, 203.0.113.9, 10.0.0.1")).toBe("203.0.113.9");
  });
  it("keeps reading the first address while it is not set", async () => {
    expect(await read(undefined, "203.0.113.9, 10.0.0.1")).toBe("203.0.113.9");
  });
});

describe("rate limits", () => {
  it("limits lookups of one booking reference from many addresses", async () => {
    const results = [];
    for (let i = 0; i < 11; i++)
      results.push(
        await trackBooking(
          { reference: "NLV-ABC123", email: "a@example.com" },
          new Headers({ "x-forwarded-for": `198.51.100.${i}` }),
        ),
      );
    expect(results[9]!.ok).toBe(true);
    expect(results[10]).toEqual({ ok: false, error: "tooManyRequests" });
  });
  it("clears only finished counters", async () => {
    await consumeRateLimit("t:live", { limit: 1, windowSeconds: 60 });
    await db.rateLimitBucket.create({ data: { key: "t:old", count: 5, resetAt: new Date(Date.now() - 1000) } });
    expect(await clearExpiredRateLimits()).toBe(1);
    expect(await consumeRateLimit("t:live", { limit: 1, windowSeconds: 60 })).toBe(false);
  });
});

describe("public AI endpoint", () => {
  const call = (body: string, ip = "198.51.100.7") =>
    mcp(new Request("http://localhost/api/mcp", { method: "POST", body, headers: { "x-forwarded-for": ip } }));
  const ping = { jsonrpc: "2.0", id: 1, method: "ping" };
  it("answers normal calls and refuses oversized or broken ones", async () => {
    expect((await call(JSON.stringify(ping))).status).toBe(200);
    expect((await call(JSON.stringify([ping, ping]))).status).toBe(200);
    expect((await call(JSON.stringify(Array(11).fill(ping)))).status).toBe(400);
    expect((await call("[null]")).status).toBe(400);
    expect((await call("{")).status).toBe(400);
    expect((await call(JSON.stringify({ ...ping, x: "a".repeat(40_000) }))).status).toBe(413);
  });
  it("limits one address to 60 requests a minute", async () => {
    for (let i = 0; i < 60; i++) await call(JSON.stringify(ping), "198.51.100.8");
    expect((await call(JSON.stringify(ping), "198.51.100.8")).status).toBe(429);
  });
});

describe("photos", () => {
  const photo = () =>
    sharp({ create: { width: 1200, height: 800, channels: 3, background: `rgb(${Math.floor(Math.random() * 255)},90,120)` } })
      .jpeg()
      .toBuffer();
  it("cannot be deleted while a page banner uses them", async () => {
    const { actor } = await makeStaff(["super_admin"]);
    const { id } = await uploadImage(actor, { name: "banner.jpg", bytes: await photo() });
    await savePageHeroes(actor, { pages: { about: id }, destinations: {} });
    await expect(trashMedia(actor, id)).rejects.toMatchObject({ code: "inUse" });
    await expect(deleteMedia(actor, id)).rejects.toMatchObject({ code: "inUse" });
    await savePageHeroes(actor, { pages: { about: null }, destinations: {} });
    await trashMedia(actor, id);
  });
  it("make a missing smaller copy once and keep it (D-082)", async () => {
    const { actor } = await makeStaff(["super_admin"]);
    const { url } = await uploadImage(actor, { name: "boat.jpg", bytes: await photo() });
    const get = (u: string) =>
      media(new Request(`http://localhost${u}`), { params: Promise.resolve({ key: u.split("/").slice(2) }) });
    const small = url.replace(".webp", "-480.webp");
    const main = (await (await get(url)).arrayBuffer()).byteLength;
    expect((await (await get(small)).arrayBuffer()).byteLength).toBeLessThan(main);
    await removeFile(small.replace("/media/", ""));
    expect((await (await get(small)).arrayBuffer()).byteLength).toBeLessThan(main);
    expect(await statStoredFile(small.replace("/media/", ""))).not.toBeNull();
    // Only the offered widths are made.
    expect((await get(url.replace(".webp", "-500.webp"))).status).toBe(404);
    expect((await get("/media/images/none/none-480.webp")).status).toBe(404);
  });
});

describe("unknown addresses answer 404", () => {
  it("covers quote pages and transfer types", async () => {
    const product = await makeProduct();
    const t = await db.productTranslation.findFirstOrThrow({ where: { productId: product.id, locale: "en" } });
    expect(await detailExists("en", matchDetailRoute(["request", t.slug])!)).toBe(true);
    expect(await detailExists("en", matchDetailRoute(["request", "nope"])!)).toBe(false);
    expect(await detailExists("en", matchDetailRoute(["premium-transfers", "nope"])!)).toBe(false);
  });
});

describe("related trips", () => {
  it("lists other trips of the same type in the same destination", async () => {
    const a = await makeProduct();
    await makeProduct();
    const row = await db.product.findUniqueOrThrow({
      where: { id: a.id },
      include: { translations: { where: { locale: "en" } } },
    });
    const p = await readProduct("en", row.type, row.translations[0]!.slug);
    expect(p!.related.length).toBeGreaterThan(0);
    expect(p!.related.length).toBeLessThanOrEqual(3);
    for (const r of p!.related) {
      expect(r.id).not.toBe(a.id);
      expect(r.type).toBe(row.type);
      expect(r.destinationKeys).toContain("hurghada");
    }
  });
});

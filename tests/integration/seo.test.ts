import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { storedRedirect } from "@/server/modules/public/exists";
import { listRedirects, saveRedirect, seoOverview, setRedirect } from "@/server/modules/seo/overview";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";

beforeEach(async () => {
  await resetDatabaseRows();
  await db.redirect.deleteMany({ where: { fromPath: { startsWith: "/test-old" } } });
});

describe("SEO redirects (D-066)", () => {
  it("saves, follows, disables and deletes a redirect", async () => {
    const { actor } = await makeStaff(["marketing_manager"]);
    await saveRedirect(actor, { fromPath: "/test-old-page", toPath: "/en/tours" });
    expect(await storedRedirect("/test-old-page")).toBe("/en/tours");
    const row = (await listRedirects(actor)).find((r) => r.fromPath === "/test-old-page")!;
    expect(row.statusCode).toBe(301);
    expect((await db.redirect.findUniqueOrThrow({ where: { id: row.id } })).hits).toBe(1);

    await setRedirect(actor, row.id, "disable");
    expect(await storedRedirect("/test-old-page")).toBeNull();
    await setRedirect(actor, row.id, "delete");
    expect(await db.redirect.findUnique({ where: { id: row.id } })).toBeNull();
  });

  it("refuses loops, dashboard paths and bad targets", async () => {
    const { actor } = await makeStaff(["marketing_manager"]);
    await expect(saveRedirect(actor, { fromPath: "/test-old-a", toPath: "/test-old-a" })).rejects.toThrow(/itself/);
    await expect(saveRedirect(actor, { fromPath: "/dashboard/x", toPath: "/en" })).rejects.toThrow(/Dashboard/);
    await expect(saveRedirect(actor, { fromPath: "/test-old-b", toPath: "http://evil.example" })).rejects.toThrow();
  });

  it("needs SEO permission", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    await expect(saveRedirect(actor, { fromPath: "/test-old-c", toPath: "/en" })).rejects.toThrow();
    await expect(seoOverview(actor)).rejects.toThrow();
  });

  it("builds the overview", async () => {
    const { actor } = await makeStaff(["marketing_manager"]);
    const o = await seoOverview(actor);
    expect(o.checked).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(o.issues)).toBe(true);
  });
});

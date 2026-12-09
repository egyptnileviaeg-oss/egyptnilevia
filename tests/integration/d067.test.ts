import sharp from "sharp";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { searchDashboard } from "@/server/modules/admin/search";
import { readLogos, saveLogos } from "@/server/modules/cms/brand";
import { uploadImage } from "@/server/modules/media/library";
import { readReels } from "@/server/modules/public/queries";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { addStaffMember } from "@/server/modules/staff/staff-service";
import { embedFor } from "@/lib/content/embed";
import { makeStaff, resetDatabaseRows, uniqueEmail } from "../support/auth-helpers";

beforeEach(resetDatabaseRows);

const jpeg = () =>
  sharp({ create: { width: 600, height: 200, channels: 3, background: { r: 10, g: 40, b: 90 } } }).jpeg().toBuffer();
const roleId = async (key: string) => (await db.role.findUniqueOrThrow({ where: { key } })).id;

describe("D-067 enhancements", () => {
  it("features reels on the home page, the About page or both", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const make = async (title: string, featureOn: string) => {
      const video = await db.mediaAsset.create({
        data: { kind: "VIDEO", storageKey: `videos/${title}/v.mp4`, bucket: "public", mimeType: "video/mp4", bytes: 10, originalFilename: "v.mp4", seoFilename: "v.mp4", checksum: `${title}-${uniqueEmail()}`, uploadedById: actor.userId, processingState: "ready", translations: {} },
      });
      await db.reel.create({ data: { videoAssetId: video.id, featureOn, sortOrder: 0, status: "PUBLISHED", translations: { en: { title } } } });
    };
    await make("R-home", "home");
    await make("R-about", "about");
    await make("R-both", "both");
    await make("R-none", "none");
    const titles = async (place: "home" | "about") => (await readReels("en", 50, embedFor, place)).map((r) => r.title).filter((t) => t.startsWith("R-")).sort();
    expect(await titles("home")).toEqual(["R-both", "R-home"]);
    expect(await titles("about")).toEqual(["R-about", "R-both"]);
  });

  it("saves header and footer logos and refuses people without publishing rights", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const img = await uploadImage(actor, { name: "logo.jpg", bytes: await jpeg() });
    await saveLogos(actor, { header: { assetId: img.id, mobileAssetId: null, height: 40, mobileHeight: 30 } });
    const logos = await readLogos();
    expect(logos.header.src).toBeTruthy();
    expect(logos.header.height).toBe(40);
    expect(logos.footer.src).toBeNull();
    const { actor: viewer } = await makeStaff(["read_only"]);
    await expect(saveLogos(viewer, {})).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("adds a staff member with a name and returns a one-time sign-up link", async () => {
    const { actor } = await makeStaff(["admin"]);
    const roleIds = [await roleId("read_only")];
    await expect(addStaffMember(actor, { email: uniqueEmail(), roleIds })).rejects.toThrow();
    const res = await addStaffMember(actor, { name: "Mona Adel", email: uniqueEmail(), roleIds });
    expect(res.url).toMatch(/^https?:\/\//);
  });

  it("searches only what the staff member may see", async () => {
    const { actor: admin } = await makeStaff(["admin"]);
    const groups = (await searchDashboard(admin, "staff")).map((h) => h.group);
    expect(groups.length).toBeGreaterThan(0);
    expect(await searchDashboard(admin, "a")).toEqual([]);
    const { actor: support } = await makeStaff(["customer_support"]);
    const hits = await searchDashboard(support, "page");
    expect(hits.every((h) => !h.href.startsWith("/dashboard/content"))).toBe(true);
  });
});

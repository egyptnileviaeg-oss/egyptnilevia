import sharp from "sharp";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  deleteCollectionItem,
  getCollection,
  moveCollectionItem,
  saveCollectionItem,
} from "@/server/modules/cms/collections";
import {
  createArticle,
  createLegalPage,
  getArticleForEdit,
  listPages,
  publishScheduledArticles,
  saveArticleSettings,
  saveArticleText,
  savePageSettings,
  savePageText,
  setArticleStatus,
} from "@/server/modules/cms/documents";
import {
  addHomepageSection,
  listHomepageSections,
  moveHomepageSection,
  saveHomepageSection,
} from "@/server/modules/cms/homepage";
import { listMedia, uploadImage } from "@/server/modules/media/library";
import {
  editImage,
  emptyTrash,
  restoreMedia,
  trashMedia,
  updateMediaMeta,
  saveFolder,
  saveVideoCover,
  uploadVideo,
  videosWithoutCover,
} from "@/server/modules/media/manage";
import { readStoredFile } from "@/server/modules/media/storage";
import {
  readArticle,
  readBanner,
  readFaqs,
  readHomepageSections,
  readPage,
  readReels,
  readTestimonials,
} from "@/server/modules/public/queries";
import { embedFor } from "@/lib/content/embed";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";
import { makeProduct } from "../support/booking-fixtures";

beforeEach(resetDatabaseRows);

let shade = 0;
async function jpeg(width = 900, height = 600) {
  shade = (shade + 41) % 255;
  return sharp({ create: { width, height, channels: 3, background: { r: shade, g: 90, b: 160 } } })
    .jpeg()
    .toBuffer();
}
const tag = () => Math.random().toString(36).slice(2, 8);

describe("content collections", () => {
  it("saves FAQs per language, publishes only complete languages and needs content:publish to go live", async () => {
    const content = await makeStaff(["content_manager"]);
    const p = await makeProduct();
    const q = `Is hotel pickup included ${tag()}?`;
    const id = await saveCollectionItem(content.actor, "faqs", null, {
      values: { showOn: p.id, group: "", sortOrder: "1", status: "PUBLISHED" },
      text: {
        en: { q, a: "Yes, from hotels in Hurghada." },
        de: { q: "Ist die Abholung inklusive?", a: "" },
      },
    });
    const faqs = await readFaqs("en", { entityType: "product", entityId: p.id });
    expect(faqs.map((f) => f.question)).toContain(q);
    expect(await readFaqs("de", { entityType: "product", entityId: p.id })).toEqual([]); // German answer missing
    expect((await readFaqs("en")).map((f) => f.question)).not.toContain(q); // not on the general page

    const sales = await makeStaff(["sales_agent"]);
    await expect(getCollection(sales.actor, "faqs")).rejects.toBeInstanceOf(AuthorizationError);
    await deleteCollectionItem(content.actor, "faqs", id);
    expect(await db.faq.count({ where: { id } })).toBe(0);
  });

  it("moves testimonials earlier and later, and refuses lists without an order", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const add = (author: string, sortOrder: string) =>
      saveCollectionItem(actor, "testimonials", null, {
        values: {
          quote: "Lovely day.",
          author,
          country: "de",
          locale: "en",
          assetId: "",
          sortOrder,
          status: "DRAFT",
        },
      });
    const a = await add(`A ${tag()}`, "1");
    const b = await add(`B ${tag()}`, "2");
    const ids = async () =>
      (await getCollection(actor, "testimonials")).items.map((i) => i.id).filter((i) => i === a || i === b);
    expect(await ids()).toEqual([a, b]);
    await moveCollectionItem(actor, "testimonials", b, "up");
    expect(await ids()).toEqual([b, a]);
    await expect(moveCollectionItem(actor, "authors", a, "up")).rejects.toThrow();
  });

  it("shows testimonials, reels and a dated banner on the website, and refuses unsafe links", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const marketing = await makeStaff(["marketing_manager"]);
    const img = await uploadImage(actor, { name: "poster.jpg", bytes: await jpeg() });
    const author = `Anna ${tag()}`;
    await saveCollectionItem(actor, "testimonials", null, {
      values: {
        quote: "The best day of our holiday.",
        author,
        country: "de",
        locale: "en",
        assetId: "",
        sortOrder: "0",
        status: "PUBLISHED",
      },
    });
    expect((await readTestimonials("en", 50)).map((t) => t.author)).toContain(author);
    expect((await readTestimonials("de", 50)).map((t) => t.author)).not.toContain(author);

    // Reels are video-only: no title, no cover, no link.
    await expect(
      saveCollectionItem(actor, "reels", null, { values: { videoAssetId: "", sortOrder: "0" } }),
    ).rejects.toThrow(/video/i);
    const clip = await uploadVideo(actor, {
      name: "Giftun.mp4",
      bytes: Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from(`ftypisom${tag()}`), Buffer.alloc(2000, 7)]),
    });
    const reel = await saveCollectionItem(actor, "reels", null, { values: { videoAssetId: clip.id, sortOrder: "0" } });
    const reels = await readReels("en", 50, embedFor);
    expect(reels.find((r) => r.id === reel)).toMatchObject({ title: "", video: clip.url, poster: null });
    // The video is in use, so it cannot go to the Trash.
    await expect(trashMedia(actor, clip.id)).rejects.toMatchObject({ code: "inUse" });
    await deleteCollectionItem(actor, "reels", reel);
    await trashMedia(actor, clip.id);
    await trashMedia(actor, img.id);

    await db.banner.deleteMany();
    await expect(
      saveCollectionItem(marketing.actor, "banners", null, {
        values: { startsAt: "", endsAt: "", status: "PUBLISHED" },
        text: { en: { text: "Winter offer", linkLabel: "See tours", href: "javascript:alert(1)" } },
      }),
    ).rejects.toThrow(/https/);
    await saveCollectionItem(marketing.actor, "banners", null, {
      values: { startsAt: "2020-01-01", endsAt: "2099-12-31", status: "PUBLISHED" },
      text: { en: { text: "Winter offer", linkLabel: "See tours", href: "/tours" } },
    });
    expect(await readBanner("en")).toMatchObject({ text: "Winter offer", href: "/en/tours" });
    expect(await readBanner("ar")).toBeNull();
    await expect(
      saveCollectionItem(actor, "banners", null, {
        values: { startsAt: "", endsAt: "", status: "DRAFT" },
        text: {},
      }),
    ).rejects.toBeInstanceOf(AuthorizationError); // banners belong to marketing
  });
});

describe("homepage builder", () => {
  it("edits, reorders and adds sections; a language without a heading hides the section there", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const { sections } = await listHomepageSections(actor);
    const intro = sections.find((s) => s.type === "intro")!;
    await saveHomepageSection(actor, intro.id, {
      enabled: true,
      settings: {},
      text: { ...intro.text, it: { title: "", body: "Solo testo" } },
    });
    expect((await readHomepageSections("it")).some((s) => s.type === "intro")).toBe(false);
    expect((await readHomepageSections("en")).find((s) => s.type === "intro")?.copy.title).toBe(
      intro.text.en?.title,
    );
    await saveHomepageSection(actor, intro.id, { enabled: true, settings: {}, text: intro.text });

    const before = (await listHomepageSections(actor)).sections.map((s) => s.id);
    await moveHomepageSection(actor, before[1]!, "up");
    expect((await listHomepageSections(actor)).sections.map((s) => s.id).slice(0, 2)).toEqual([
      before[1],
      before[0],
    ]);
    await moveHomepageSection(actor, before[1]!, "down");

    await db.homepageSection.deleteMany({ where: { type: "testimonials" } });
    const added = await addHomepageSection(actor, "testimonials");
    await expect(addHomepageSection(actor, "testimonials")).rejects.toThrow(/already/);
    await db.homepageSection.delete({ where: { id: added } });

    await expect(
      saveHomepageSection(actor, intro.id, {
        enabled: true,
        settings: {},
        text: { en: { title: "x", primaryHref: "javascript:x" } },
      }),
    ).resolves.toBeUndefined(); // intro has no link fields: unknown keys are ignored
    await saveHomepageSection(actor, intro.id, { enabled: true, settings: {}, text: intro.text });
    const viewer = await makeStaff(["marketing_manager"]);
    await expect(
      saveHomepageSection(viewer.actor, intro.id, { enabled: false, settings: {}, text: {} }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("pages and articles", () => {
  it("shows a published legal page as unreviewed until its legal review is recorded", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const title = `Cookie policy ${tag()}`;
    const id = await createLegalPage(actor, { title });
    const page = (await listPages(actor)).find((p) => p.id === id)!;
    const body =
      "## Cookies\n\nWe use only the cookies needed to run the site.\n\nSee [our privacy page](/legal/privacy).";
    await savePageText(actor, id, "en", { title, slug: "", body, status: "PUBLISHED" });
    await savePageSettings(actor, id, { heroAssetId: "", status: "PUBLISHED" });
    expect((await readPage("en", page.key))?.reviewed).toBe(false);
    await savePageText(actor, id, "en", { title, slug: "", body, status: "PUBLISHED", legalReviewed: true });
    const live = await readPage("en", page.key);
    expect(live?.reviewed).toBe(true);
    expect(live?.title).toBe(title);
    expect(JSON.stringify(live?.body)).toContain('"href":"/legal/privacy"');
  });

  it("writes, schedules and publishes an article with a cover, author and tags", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const category = await db.articleCategory.findFirstOrThrow();
    const title = `Snorkelling at Giftun ${tag()}`;
    const id = await createArticle(actor, { title, categoryId: category.id });
    const body = Array.from(
      { length: 50 },
      () => "Clear water and coral gardens close to Hurghada make Giftun a fine day out.",
    ).join("\n\n");
    await expect(
      saveArticleText(actor, id, "en", { title, slug: "", excerpt: "", body, status: "PUBLISHED" }),
    ).rejects.toThrow(/summary/);
    await saveArticleText(actor, id, "en", {
      title,
      slug: "",
      excerpt: "A day on Giftun Island.",
      body,
      status: "PUBLISHED",
    });
    await expect(setArticleStatus(actor, id, { action: "publish" })).rejects.toThrow(/cover/);
    const img = await uploadImage(actor, { name: "giftun.jpg", bytes: await jpeg() });
    await saveArticleSettings(actor, id, {
      categoryId: category.id,
      authorId: "",
      coverAssetId: img.id,
      isFeatured: false,
      tagIds: [],
    });
    await expect(
      setArticleStatus(actor, id, { action: "schedule", publishAt: "2001-01-01T10:00" }),
    ).rejects.toThrow(/future/);
    await setArticleStatus(actor, id, { action: "schedule", publishAt: "2099-01-01T10:00" });
    const a = await getArticleForEdit(actor, id);
    expect(a?.status).toBe("SCHEDULED");
    expect(a?.publishAt).toBe("2099-01-01T10:00");
    expect(a?.readingMinutes).toBeGreaterThan(1);
    const slug = a!.texts.en!.slug;
    expect(await readArticle("en", slug)).toBeNull();
    await db.article.update({ where: { id }, data: { publishAt: new Date(Date.now() - 1000) } });
    expect(await publishScheduledArticles()).toBeGreaterThanOrEqual(1);
    expect((await readArticle("en", slug))?.title).toBe(title);
    await expect(trashMedia(actor, img.id)).rejects.toMatchObject({ code: "inUse" });
  });
});

describe("media library management", () => {
  it("organises, crops around the focal point, trashes, restores and empties the Trash", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const up = await uploadImage(actor, { name: "Luxor Temple.jpg", bytes: await jpeg(1800, 1200) });
    const folderId = await saveFolder(actor, null, `Luxor ${tag()}`);
    await updateMediaMeta(actor, up.id, { folderId, tags: "Temples, luxor, temples" });
    const inFolder = await listMedia(actor, { folderId });
    expect(inFolder.rows.map((r) => r.id)).toEqual([up.id]);
    expect(inFolder.rows[0]!.tags).toEqual(["temples", "luxor"]);
    expect((await listMedia(actor, { tag: "luxor" })).rows.map((r) => r.id)).toContain(up.id);

    const edited = await editImage(actor, up.id, { rotate: 90, aspect: "1:1", focalX: 0.5, focalY: 0.2 });
    expect(edited.url).not.toBe(up.url);
    const asset = await db.mediaAsset.findUniqueOrThrow({ where: { id: up.id } });
    expect(asset.width).toBe(asset.height); // square
    expect(await readStoredFile(up.url.replace(/^\/media\//, ""))).toBeNull(); // old version removed
    const reset = await editImage(actor, up.id, { rotate: 0, aspect: "original", focalX: 0.5, focalY: 0.5 });
    const meta = await sharp((await readStoredFile(reset.url.replace(/^\/media\//, "")))!).metadata();
    expect([meta.width, meta.height]).toEqual([1800, 1200]); // back to the uploaded photo

    await trashMedia(actor, up.id);
    expect((await listMedia(actor, {})).rows.map((r) => r.id)).not.toContain(up.id);
    expect((await listMedia(actor, { trash: true })).rows.map((r) => r.id)).toContain(up.id);
    await restoreMedia(actor, up.id);
    await trashMedia(actor, up.id);
    await emptyTrash(actor);
    expect(await db.mediaAsset.count({ where: { id: up.id } })).toBe(0);
  });

  it("accepts MP4 and WebM videos by their contents only", async () => {
    const { actor } = await makeStaff(["content_manager"]);
    const mp4 = Buffer.concat([
      Buffer.from([0, 0, 0, 0x18]),
      Buffer.from(`ftypisom${tag()}`),
      Buffer.alloc(2000, 7),
    ]);
    const v = await uploadVideo(actor, { name: "Reef Dive.mp4", bytes: mp4 });
    expect(v.url).toMatch(/^\/media\/videos\/[a-z0-9]+\/reef-dive\.mp4$/);
    await expect(
      uploadVideo(actor, { name: "fake.mp4", bytes: Buffer.from("not a video at all") }),
    ).rejects.toThrow(/MP4 or WebM/);
    expect((await listMedia(actor, { kind: "VIDEO" })).rows.map((r) => r.id)).toContain(v.id);

    // A cover is stored beside the video once, and only staff who may upload can make one (D-082).
    expect((await videosWithoutCover(actor)).map((x) => x.id)).toContain(v.id);
    const frame = await sharp({ create: { width: 1200, height: 2000, channels: 3, background: "#127" } }).jpeg().toBuffer();
    await expect(saveVideoCover(actor, v.id, Buffer.from("no picture"))).rejects.toThrow();
    await saveVideoCover(actor, v.id, frame);
    const cover = await readStoredFile(v.url.replace("/media/", "").replace(".mp4", ".webp"));
    expect((await sharp(cover!).metadata()).width).toBe(640);
    expect((await videosWithoutCover(actor)).map((x) => x.id)).not.toContain(v.id);
    const { actor: finance } = await makeStaff(["finance_manager"]);
    await expect(videosWithoutCover(finance)).rejects.toThrow(AuthorizationError);
    await expect(saveVideoCover(finance, v.id, frame)).rejects.toThrow(AuthorizationError);
  });
});

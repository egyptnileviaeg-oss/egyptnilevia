import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { PHOTO_WIDTHS } from "@/lib/photo";
import { COPY_QUALITY } from "./copies";
import { deleteMedia, MediaError, seoName } from "./library";
import { putFile, readStoredFile, removeFile, removeFolder, statStoredFile } from "./storage";
import { mediaUrl } from "./urls";
import { countUses } from "./usage";

/**
 * Media library management (Phase 7): folders, tags, image editing (rotate, crop to a shape around the
 * focal point), the Trash and the video library. Every function checks its permission and is audited.
 */

const log = (actor: StaffActor, action: string, entityId: string, after?: object) =>
  audit({
    actorId: actor.userId,
    action,
    entityType: "MediaAsset",
    entityId,
    after,
    ipAddress: actor.ipAddress,
  });

// ───────────── Folders and tags ─────────────

export async function listFolders(actor: StaffActor) {
  authorize(actor, "media:view");
  const rows = await db.mediaFolder.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { assets: { where: { deletedAt: null } } } } },
  });
  return rows.map((f) => ({ id: f.id, name: f.name, count: f._count.assets }));
}

const folderName = z.string().trim().min(1, "Enter a folder name").max(120);

export async function saveFolder(actor: StaffActor, id: string | null, raw: unknown) {
  authorize(actor, "media:edit");
  const name = folderName.parse(raw);
  if (await db.mediaFolder.findFirst({ where: { name, ...(id ? { id: { not: id } } : {}) } }))
    throw new EditError("A folder with this name already exists.");
  const f = id
    ? await db.mediaFolder.update({ where: { id }, data: { name } }).catch(() => {
        throw new EditError("This folder no longer exists.");
      })
    : await db.mediaFolder.create({ data: { name } });
  await audit({
    actorId: actor.userId,
    action: id ? "media.folder.rename" : "media.folder.create",
    entityType: "MediaFolder",
    entityId: f.id,
    ipAddress: actor.ipAddress,
  });
  return f.id;
}

export async function deleteFolder(actor: StaffActor, id: string) {
  authorize(actor, "media:edit");
  if (await db.mediaAsset.count({ where: { folderId: id, deletedAt: null } }))
    throw new EditError("Move the files out of this folder first.");
  await db.mediaAsset.updateMany({ where: { folderId: id }, data: { folderId: null } });
  await db.mediaFolder.delete({ where: { id } }).catch(() => {
    throw new EditError("This folder no longer exists.");
  });
  await audit({
    actorId: actor.userId,
    action: "media.folder.delete",
    entityType: "MediaFolder",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

const metaSchema = z.object({
  folderId: z.string().max(32).default(""),
  tags: z
    .string()
    .max(400)
    .default("")
    .transform((v) =>
      [
        ...new Set(
          v
            .split(",")
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        ),
      ]
        .slice(0, 20)
        .map((t) => t.slice(0, 40)),
    ),
});

/** Folder and tags (comma-separated) of a file. */
export async function updateMediaMeta(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "media:edit");
  const input = metaSchema.parse(raw);
  if (input.folderId && !(await db.mediaFolder.count({ where: { id: input.folderId } })))
    throw new EditError("This folder no longer exists.");
  const r = await db.mediaAsset.updateMany({
    where: { id, deletedAt: null },
    data: { folderId: input.folderId || null, tags: input.tags },
  });
  if (!r.count) throw new MediaError("notFound");
  await log(actor, "media.meta", id, { folderId: input.folderId || null, tags: input.tags });
}

// ───────────── Image editing ─────────────

export const ASPECTS = {
  original: null,
  "16:9": 16 / 9,
  "3:2": 3 / 2,
  "4:3": 4 / 3,
  "1:1": 1,
  "4:5": 4 / 5,
} as const;
const editSchema = z.object({
  rotate: z.coerce.number().refine((n) => [0, 90, 180, 270].includes(n), "Choose a rotation."),
  aspect: z.enum(Object.keys(ASPECTS) as [keyof typeof ASPECTS, ...(keyof typeof ASPECTS)[]]),
  focalX: z.coerce.number().min(0).max(1),
  focalY: z.coerce.number().min(0).max(1),
});

/**
 * Rotates and crops an image to a shape, centred on the focal point, then rebuilds every size under a
 * new file name (cached copies of the old version are never served by mistake). The first edit keeps the
 * uploaded version as `source.webp`, so later edits always start from the full photo and can be undone
 * by choosing "original" with no rotation.
 */
export async function editImage(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "media:edit");
  const input = editSchema.parse(raw);
  const a = await db.mediaAsset.findFirst({
    where: { id, deletedAt: null, kind: "IMAGE" },
    include: { variants: true },
  });
  if (!a) throw new MediaError("notFound");
  const folder = a.storageKey.split("/").slice(0, 2).join("/");
  const sourceKey = `${folder}/source.webp`;
  let source = await readStoredFile(sourceKey);
  if (!source) {
    source = await readStoredFile(a.storageKey);
    if (!source) throw new MediaError("notFound");
    await putFile(sourceKey, source);
  }
  let img = sharp(source).rotate(input.rotate);
  const meta = await sharp(await img.clone().toBuffer()).metadata();
  const W = meta.width!;
  const H = meta.height!;
  const ratio = ASPECTS[input.aspect];
  let focalX = input.focalX;
  let focalY = input.focalY;
  if (ratio) {
    const cw = Math.min(W, Math.round(H * ratio));
    const ch = Math.min(H, Math.round(W / ratio));
    const left = Math.round(Math.min(Math.max(input.focalX * W - cw / 2, 0), W - cw));
    const top = Math.round(Math.min(Math.max(input.focalY * H - ch / 2, 0), H - ch));
    img = sharp(await img.toBuffer()).extract({ left, top, width: cw, height: ch });
    // The focal point is kept in the cropped photo's own coordinates.
    focalX = Math.min(1, Math.max(0, (input.focalX * W - left) / cw));
    focalY = Math.min(1, Math.max(0, (input.focalY * H - top) / ch));
  }
  const base = await img.toBuffer();
  const name = `${(a.seoFilename ?? "image").replace(/\.webp$/, "")}-e${Date.now().toString(36)}`;
  const main = await sharp(base).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const mainKey = `${folder}/${name}.webp`;
  await putFile(mainKey, main.data);
  const variants = [];
  for (const width of PHOTO_WIDTHS.filter((w) => w < main.info.width)) {
    const v = await sharp(base).resize({ width }).webp({ quality: COPY_QUALITY }).toBuffer({ resolveWithObject: true });
    const key = `${folder}/${name}-${width}.webp`;
    await putFile(key, v.data);
    variants.push({
      preset: `w${width}`,
      format: "webp",
      width: v.info.width,
      height: v.info.height,
      storageKey: key,
      bytes: v.info.size,
    });
  }
  const old = new Set([
    a.storageKey,
    ...a.variants.map((v) => v.storageKey),
    // Copies made on request are not listed as variants.
    ...PHOTO_WIDTHS.map((w) => a.storageKey.replace(/\.webp$/, `-${w}.webp`)),
  ]);
  await db.$transaction([
    db.mediaVariant.deleteMany({ where: { assetId: id } }),
    db.mediaAsset.update({
      where: { id },
      data: {
        storageKey: mainKey,
        width: main.info.width,
        height: main.info.height,
        bytes: main.info.size,
        focalX: focalX.toFixed(4),
        focalY: focalY.toFixed(4),
        crops: { rotate: input.rotate, aspect: input.aspect },
        variants: { create: variants },
      },
    }),
  ]);
  for (const key of old) if (key !== sourceKey) await removeFile(key).catch(() => undefined);
  await log(actor, "media.edit", id, { rotate: input.rotate, aspect: input.aspect });
  return { url: mediaUrl({ storageKey: mainKey, bucket: a.bucket })! };
}

/** Moves only the focal point (no new files). */
export async function setFocalPoint(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "media:edit");
  const p = editSchema.pick({ focalX: true, focalY: true }).parse(raw);
  const r = await db.mediaAsset.updateMany({
    where: { id, deletedAt: null },
    data: { focalX: p.focalX.toFixed(4), focalY: p.focalY.toFixed(4) },
  });
  if (!r.count) throw new MediaError("notFound");
  await log(actor, "media.focal", id);
}

// ───────────── Trash ─────────────

async function timesUsed(id: string) {
  const uses = await countUses(id);
  if (uses === null) throw new MediaError("notFound");
  return uses;
}

/** A file used anywhere on the website cannot go to the Trash. */
export async function trashMedia(actor: StaffActor, id: string) {
  authorize(actor, "media:delete");
  if ((await timesUsed(id)) > 0) throw new MediaError("inUse");
  const r = await db.mediaAsset.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (!r.count) throw new MediaError("notFound");
  await log(actor, "media.trash", id);
}

export async function restoreMedia(actor: StaffActor, id: string) {
  authorize(actor, "media:delete");
  const r = await db.mediaAsset.updateMany({
    where: { id, deletedAt: { not: null } },
    data: { deletedAt: null },
  });
  if (!r.count) throw new MediaError("notFound");
  await log(actor, "media.restore", id);
}

/** Deletes every file in the Trash for good. Returns how many were deleted. */
export async function emptyTrash(actor: StaffActor) {
  authorize(actor, "media:delete");
  const rows = await db.mediaAsset.findMany({ where: { deletedAt: { not: null } }, select: { id: true } });
  let n = 0;
  for (const r of rows) {
    await deleteMedia(actor, r.id).then(
      () => n++,
      () => undefined,
    );
  }
  return n;
}

// ───────────── Videos ─────────────

const VIDEO_TYPES: { ext: "mp4" | "webm"; mime: string; test: (b: Buffer) => boolean }[] = [
  // ISO media: "ftyp" at offset 4 (MP4, M4V, QuickTime-compatible MP4).
  {
    ext: "mp4",
    mime: "video/mp4",
    test: (b) =>
      b.subarray(4, 8).toString("latin1") === "ftyp" && !/^qt  /.test(b.subarray(8, 12).toString("latin1")),
  },
  // Matroska/WebM: EBML header.
  {
    ext: "webm",
    mime: "video/webm",
    test: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  },
];

/**
 * Codecs that desktop browsers play but iPhone Safari does not (it shows a crossed-out play icon):
 * WebM, AV1, VP9 and HEVC tagged "hev1" (Safari needs "hvc1"). Read from the MP4 sample descriptions.
 */
function phoneUnplayable(b: Buffer, ext: "mp4" | "webm"): string | null {
  if (ext === "webm") return "WebM";
  const bad: Record<string, string> = { av01: "AV1", vp09: "VP9", vp08: "VP8", hev1: "HEVC (hev1)" };
  for (let i = b.indexOf("stsd", 0, "latin1"); i !== -1; i = b.indexOf("stsd", i + 4, "latin1")) {
    const codec = b.subarray(i + 16, i + 20).toString("latin1");
    if (bad[codec]) return bad[codec];
  }
  return null;
}

export function videoMaxBytes() {
  return env().MEDIA_MAX_VIDEO_MB * 1024 * 1024;
}

/** Stores an MP4 or WebM video as uploaded (the type is read from the file contents, never its name). */
export async function uploadVideo(actor: StaffActor, file: { name: string; bytes: Buffer }) {
  authorize(actor, "media:create");
  if (file.bytes.length > videoMaxBytes()) throw new MediaError("tooLarge");
  const type = VIDEO_TYPES.find((t) => t.test(file.bytes));
  if (!type) throw new EditError("This file is not an MP4 or WebM video.");
  const blocked = phoneUnplayable(file.bytes, type.ext);
  if (blocked)
    throw new EditError(
      `This video is encoded as ${blocked}, which iPhones cannot play. Export it as MP4 with H.264 (for example with HandBrake or CapCut, "H.264" / "Most compatible") and upload it again.`,
    );
  const checksum = createHash("sha256").update(file.bytes).digest("hex");
  const existing = await db.mediaAsset.findFirst({ where: { checksum, deletedAt: null } });
  if (existing) return { id: existing.id, url: mediaUrl(existing)!, duplicate: true };
  const name = seoName(file.name);
  const asset = await db.mediaAsset.create({
    data: {
      kind: "VIDEO",
      storageKey: `pending/${checksum}`,
      bucket: "public",
      mimeType: type.mime,
      bytes: file.bytes.length,
      originalFilename: file.name.slice(0, 255),
      seoFilename: `${name}.${type.ext}`,
      checksum,
      uploadedById: actor.userId,
      processingState: "processing",
      translations: {},
    },
  });
  const folder = `videos/${asset.id.toLowerCase()}`;
  const key = `${folder}/${name}.${type.ext}`;
  try {
    await putFile(key, file.bytes);
    await db.mediaAsset.update({
      where: { id: asset.id },
      data: { storageKey: key, processingState: "ready" },
    });
  } catch (e) {
    await db.mediaAsset.delete({ where: { id: asset.id } }).catch(() => undefined);
    await removeFolder(folder).catch(() => undefined);
    throw e;
  }
  await log(actor, "media.upload", asset.id, { kind: "VIDEO" });
  return { id: asset.id, url: mediaUrl({ storageKey: key, bucket: "public" })!, duplicate: false };
}

const COVER_WIDTH = 640;
const coverKey = (videoKey: string) => videoKey.replace(/\.(mp4|webm)$/, ".webp");

/** Videos that have no cover picture yet, newest first (the staff browser makes them, D-082). */
export async function videosWithoutCover(actor: StaffActor, take = 20) {
  authorize(actor, "media:create");
  const videos = await db.mediaAsset.findMany({
    where: { kind: "VIDEO", deletedAt: null, processingState: "ready" },
    orderBy: { createdAt: "desc" },
    select: { id: true, storageKey: true, bucket: true },
  });
  const missing: { id: string; url: string }[] = [];
  for (const v of videos) {
    if (missing.length >= take) break;
    const url = mediaUrl(v);
    if (url && !(await statStoredFile(coverKey(v.storageKey)))) missing.push({ id: v.id, url });
  }
  return missing;
}

/** Stores a video's cover beside the video file. An existing cover is kept: its address is cached for a year. */
export async function saveVideoCover(actor: StaffActor, id: string, bytes: Buffer) {
  authorize(actor, "media:create");
  const video = await db.mediaAsset.findFirst({
    where: { id, kind: "VIDEO", deletedAt: null, processingState: "ready" },
    select: { storageKey: true },
  });
  if (!video) throw new MediaError("notFound");
  const key = coverKey(video.storageKey);
  if (key === video.storageKey || (await statStoredFile(key))) return;
  let cover: Buffer;
  try {
    cover = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .resize({ width: COVER_WIDTH, withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
  } catch {
    throw new MediaError("notImage");
  }
  await putFile(key, cover);
  await log(actor, "media.cover", id);
}

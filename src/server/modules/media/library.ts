import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import sharp from "sharp";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { audit } from "@/server/modules/audit/audit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { putFile, removeFolder } from "./storage";
import { mediaUrl } from "./urls";

/**
 * Image library (core of Phase 7, pulled forward for product photos). Uploads are decoded with sharp:
 * anything that is not a real JPEG, PNG, WebP, AVIF or HEIF image is refused whatever its name or
 * declared type. Images are turned upright, stripped of metadata (camera location) and stored as WebP
 * at a main size and three widths.
 */
export const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "avif", "heif"]);
const MAIN_MAX = 2400;
const WIDTHS = [480, 960, 1600];

export type UploadError = "tooLarge" | "notImage" | "tooSmall";
const MEDIA_MESSAGES: Record<UploadError | "inUse" | "notFound", string> = {
  tooLarge: "The file is too large.",
  notImage: "This file is not a JPEG, PNG, WebP, AVIF or HEIC image.",
  tooSmall: "The image is too small (at least 320 × 200 pixels).",
  inUse: "This image is used on the website. Remove it from those pages first.",
  notFound: "This image no longer exists.",
};

export class MediaError extends Error {
  constructor(public readonly code: UploadError | "inUse" | "notFound") {
    super(MEDIA_MESSAGES[code]);
  }
}

export function seoName(filename: string): string {
  const base = filename
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "image";
}

export async function uploadImage(
  actor: StaffActor,
  file: { name: string; bytes: Buffer },
  alt = "",
): Promise<{ id: string; url: string; duplicate: boolean }> {
  authorize(actor, "media:create");
  if (file.bytes.length > env().MEDIA_MAX_UPLOAD_MB * 1024 * 1024) throw new MediaError("tooLarge");
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(file.bytes, { limitInputPixels: 80_000_000 }).metadata();
  } catch {
    throw new MediaError("notImage");
  }
  if (!meta.format || !ACCEPTED_FORMATS.has(meta.format)) throw new MediaError("notImage");
  if ((meta.width ?? 0) < 320 || (meta.height ?? 0) < 200) throw new MediaError("tooSmall");

  const checksum = createHash("sha256").update(file.bytes).digest("hex");
  const existing = await db.mediaAsset.findFirst({ where: { checksum, deletedAt: null } });
  if (existing) return { id: existing.id, url: mediaUrl(existing)!, duplicate: true };

  const upright = sharp(file.bytes).rotate();
  const main = await upright
    .clone()
    .resize({ width: MAIN_MAX, height: MAIN_MAX, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const asset = await db.mediaAsset.create({
    data: {
      kind: "IMAGE",
      storageKey: `pending/${checksum}`,
      bucket: "public",
      mimeType: "image/webp",
      bytes: main.info.size,
      width: main.info.width,
      height: main.info.height,
      originalFilename: file.name.slice(0, 255),
      seoFilename: `${seoName(file.name)}.webp`,
      checksum,
      uploadedById: actor.userId,
      processingState: "processing",
      translations: alt.trim() ? { en: { alt: alt.trim().slice(0, 300) } } : {},
    },
  });
  const name = seoName(file.name);
  const folder = `images/${asset.id.toLowerCase()}`;
  try {
    await putFile(`${folder}/${name}.webp`, main.data);
    const variants = [];
    for (const width of WIDTHS.filter((w) => w < main.info.width)) {
      const v = await upright
        .clone()
        .resize({ width })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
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
    await db.mediaAsset.update({
      where: { id: asset.id },
      data: {
        storageKey: `${folder}/${name}.webp`,
        processingState: "ready",
        variants: { create: variants },
      },
    });
  } catch (e) {
    await db.mediaAsset.delete({ where: { id: asset.id } }).catch(() => undefined);
    await removeFolder(folder).catch(() => undefined);
    throw e;
  }
  await audit({
    actorId: actor.userId,
    action: "media.upload",
    entityType: "MediaAsset",
    entityId: asset.id,
    ipAddress: actor.ipAddress,
  });
  return {
    id: asset.id,
    url: mediaUrl({ storageKey: `${folder}/${name}.webp`, bucket: "public" })!,
    duplicate: false,
  };
}

const PAGE = 48;

export type MediaFilter = {
  q?: string;
  page?: number;
  kind?: "IMAGE" | "VIDEO";
  folderId?: string;
  tag?: string;
  trash?: boolean;
};

export async function listMedia(actor: StaffActor, filter: MediaFilter = {}) {
  authorize(actor, filter.trash ? "media:delete" : "media:view");
  const q = filter.q?.trim().slice(0, 100);
  const tag = filter.tag?.trim().toLowerCase().slice(0, 40);
  const where: Prisma.MediaAssetWhereInput = {
    kind: filter.kind ?? "IMAGE",
    deletedAt: filter.trash ? { not: null } : null,
    processingState: "ready",
    ...(q ? { OR: [{ originalFilename: { contains: q } }, { seoFilename: { contains: q } }] } : {}),
    ...(filter.folderId ? { folderId: filter.folderId === "none" ? null : filter.folderId } : {}),
    ...(tag ? { tags: { array_contains: tag } } : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total] = await Promise.all([
    db.mediaAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        storageKey: true,
        bucket: true,
        width: true,
        height: true,
        bytes: true,
        originalFilename: true,
        translations: true,
        createdAt: true,
        deletedAt: true,
        mimeType: true,
        folderId: true,
        tags: true,
        focalX: true,
        focalY: true,
        variants: { select: { storageKey: true, width: true }, orderBy: { width: "asc" } },
        _count: {
          select: { productGallery: true, productCovers: true, destinationHeros: true, usages: true },
        },
      },
    }),
    db.mediaAsset.count({ where }),
  ]);
  return {
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    total,
    rows: rows.map((r) => {
      const thumb = r.variants[0] ?? r;
      const alt = (r.translations ?? {}) as Record<string, { alt?: string }>;
      return {
        id: r.id,
        url: mediaUrl(r)!,
        thumbUrl: mediaUrl({ storageKey: thumb.storageKey, bucket: r.bucket })!,
        width: r.width,
        height: r.height,
        bytes: r.bytes,
        filename: r.originalFilename,
        alt: Object.fromEntries(locales.map((l) => [l, alt[l]?.alt ?? ""])) as Record<string, string>,
        uses: r._count.productGallery + r._count.productCovers + r._count.destinationHeros + r._count.usages,
        createdAt: r.createdAt,
        deletedAt: r.deletedAt,
        mimeType: r.mimeType,
        folderId: r.folderId,
        tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
        focalX: r.focalX === null ? 0.5 : Number(r.focalX),
        focalY: r.focalY === null ? 0.5 : Number(r.focalY),
      };
    }),
  };
}

const altSchema = z.partialRecord(z.enum(locales), z.string().trim().max(300));

export async function updateMediaAlt(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "media:edit");
  const alt = altSchema.parse(raw);
  const asset = await db.mediaAsset.findFirst({
    where: { id, deletedAt: null },
    select: { translations: true },
  });
  if (!asset) throw new MediaError("notFound");
  const current = (asset.translations ?? {}) as Record<string, Record<string, string>>;
  const next = { ...current };
  for (const [l, text] of Object.entries(alt)) next[l] = { ...(next[l] ?? {}), alt: text };
  await db.mediaAsset.update({ where: { id }, data: { translations: next } });
  await audit({
    actorId: actor.userId,
    action: "media.alt",
    entityType: "MediaAsset",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

/** Deletes a file for good: it must be unused (product photos, destination photos, any recorded usage). */
export async function deleteMedia(actor: StaffActor, id: string) {
  authorize(actor, "media:delete");
  const a = await db.mediaAsset.findFirst({
    where: { id },
    select: {
      storageKey: true,
      _count: { select: { productGallery: true, productCovers: true, destinationHeros: true, usages: true } },
    },
  });
  if (!a) throw new MediaError("notFound");
  const c = a._count;
  if (c.productGallery + c.productCovers + c.destinationHeros + c.usages > 0) throw new MediaError("inUse");
  await db.mediaAsset.delete({ where: { id } });
  await removeFolder(a.storageKey.split("/").slice(0, 2).join("/")).catch(() => undefined);
  await audit({
    actorId: actor.userId,
    action: "media.delete",
    entityType: "MediaAsset",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

/** Newest ready files for the pickers in content editors (images, or videos with their poster). */
export async function listPickerMedia(actor: StaffActor, kind: "IMAGE" | "VIDEO" = "IMAGE") {
  if (!hasPermission(actor.permissions, "media:view")) return [];
  const rows = await db.mediaAsset.findMany({
    where: { kind, deletedAt: null, processingState: "ready" },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      storageKey: true,
      bucket: true,
      originalFilename: true,
      variants: { select: { storageKey: true }, orderBy: { width: "asc" }, take: 1 },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    filename: r.originalFilename,
    url: mediaUrl(r)!,
    thumbUrl: mediaUrl({ storageKey: (r.variants[0] ?? r).storageKey, bucket: r.bucket })!,
  }));
}
export type PickerMedia = Awaited<ReturnType<typeof listPickerMedia>>[number];

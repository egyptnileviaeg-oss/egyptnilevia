import "server-only";
import sharp from "sharp";
import { PHOTO_WIDTHS } from "@/lib/photo";
import { putFile, readStoredFile } from "./storage";

export const COPY_QUALITY = 78;
const COPY = new RegExp(`-(${PHOTO_WIDTHS.join("|")})\\.webp$`);
const working = new Map<string, Promise<Buffer | null>>();

/**
 * A stored photo, or one of its smaller copies. A copy that does not exist yet (photos uploaded before that
 * width was offered) is made from the main file once and kept (D-082). Only the fixed widths of
 * `PHOTO_WIDTHS` are ever made, so each photo has a small, known number of files.
 */
export async function readPhoto(key: string): Promise<Buffer | null> {
  const stored = await readStoredFile(key);
  if (stored) return stored;
  const width = Number(key.match(COPY)?.[1]);
  if (!width) return null;
  const running = working.get(key);
  if (running) return running;
  const job = makeCopy(key, width).finally(() => working.delete(key));
  working.set(key, job);
  return job;
}

async function makeCopy(key: string, width: number): Promise<Buffer | null> {
  const main = await readStoredFile(key.replace(COPY, ".webp"));
  if (!main) return null;
  try {
    if (((await sharp(main).metadata()).width ?? 0) <= width) return main;
    const copy = await sharp(main).resize({ width }).webp({ quality: COPY_QUALITY }).toBuffer();
    await putFile(key, copy).catch((e) => console.error("[media copy]", e));
    return copy;
  } catch (e) {
    console.error("[media copy]", e);
    return main;
  }
}

import "server-only";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/server/env";

/**
 * Media files on the server's disk (D-045). Keys are relative paths such as
 * `images/<assetId>/<name>-960.webp`; they never contain `..` and are resolved inside MEDIA_ROOT only.
 * Hostinger Cloud keeps this folder between deploys when it lives outside the app directory.
 */
const KEY = /^[a-z0-9][a-z0-9/_.-]{0,250}$/;

export function isSafeKey(key: string): boolean {
  return KEY.test(key) && !key.split("/").some((part) => part === "" || part === "." || part === "..");
}

function root() {
  return path.resolve(process.cwd(), env().MEDIA_ROOT);
}

function resolveKey(key: string): string {
  if (!isSafeKey(key)) throw new Error("Unsafe media key");
  const full = path.resolve(root(), key);
  if (!full.startsWith(root() + path.sep)) throw new Error("Unsafe media key");
  return full;
}

export async function putFile(key: string, data: Buffer): Promise<void> {
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readStoredFile(key: string): Promise<Buffer | null> {
  if (!isSafeKey(key)) return null;
  try {
    const full = resolveKey(key);
    if (!(await stat(full)).isFile()) return null;
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function removeFolder(prefix: string): Promise<void> {
  await rm(resolveKey(prefix), { recursive: true, force: true });
}

/** Size and a byte-range stream of a stored file (videos are served in ranges), or null. */
export async function statStoredFile(key: string): Promise<{ size: number; full: string } | null> {
  if (!isSafeKey(key)) return null;
  try {
    const full = resolveKey(key);
    const s = await stat(full);
    return s.isFile() ? { size: s.size, full } : null;
  } catch {
    return null;
  }
}

export async function removeFile(key: string): Promise<void> {
  await rm(resolveKey(key), { force: true });
}

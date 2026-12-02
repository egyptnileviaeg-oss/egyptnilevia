import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "@/server/env";

/**
 * Encryption for integration secrets kept in the database (D-062): AES-256-GCM with a key derived from
 * INTEGRATIONS_SECRET (or BETTER_AUTH_SECRET). Changing that secret makes saved keys unreadable, so
 * they then have to be entered again.
 */
const key = () => {
  const e = env();
  return Buffer.from(
    hkdfSync("sha256", e.INTEGRATIONS_SECRET ?? e.BETTER_AUTH_SECRET, "egypt-nilevia", "integrations-v1", 32),
  );
};

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), data]
    .map((b) => (typeof b === "string" ? b : b.toString("base64url")))
    .join(".");
}

export function unseal(sealed: string): string | null {
  const [v, iv, tag, data] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

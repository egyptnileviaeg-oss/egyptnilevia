import "server-only";
import QRCode from "qrcode";
import { z } from "zod";
import { getAuth } from "@/server/modules/auth/auth";
import { authErrorKey } from "@/server/modules/auth/errors";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp } from "@/server/modules/security/request";

/**
 * Account security for customers: password change and optional two-step sign-in with an
 * authenticator app (the same Better Auth plugin that staff must use).
 */
export type SecurityError =
  "invalidPassword" | "passwordTooShort" | "weakPassword" | "invalidCode" | "tooMany" | "expired" | "generic";

const newPassword = z.string().min(10).max(128);
const password = z.string().min(1).max(128);
const code = z.string().trim().min(6).max(20);

function mapError(error: unknown): SecurityError {
  const key = authErrorKey(error);
  if (key === "invalidCredentials") return "invalidPassword";
  if (key === "weakPassword") return "weakPassword";
  if (key === "tooManyAttempts") return "tooMany";
  return "generic";
}

export async function changeMyPassword(
  headers: Headers,
  userId: string,
  raw: { current: unknown; next: unknown },
): Promise<{ ok: true } | { ok: false; error: SecurityError }> {
  const current = password.safeParse(raw.current);
  if (!current.success) return { ok: false, error: "invalidPassword" };
  const next = newPassword.safeParse(raw.next);
  if (!next.success) return { ok: false, error: "passwordTooShort" };
  if (!(await consumeAll([`password-change:user:${userId}`], RATE_LIMITS.passwordChange))) {
    return { ok: false, error: "tooMany" };
  }
  try {
    // Signs out every other device: whoever knew the old password loses access.
    await getAuth().api.changePassword({
      body: { currentPassword: current.data, newPassword: next.data, revokeOtherSessions: true },
      headers,
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: mapError(error) };
  }
}

export async function beginMyTwoFactor(
  headers: Headers,
  raw: { password: unknown },
): Promise<
  { ok: true; qrDataUrl: string; secret: string; backupCodes: string[] } | { ok: false; error: SecurityError }
> {
  const p = password.safeParse(raw.password);
  if (!p.success) return { ok: false, error: "invalidPassword" };
  try {
    const result = await getAuth().api.enableTwoFactor({ body: { password: p.data }, headers });
    if (result.method !== "totp") return { ok: false, error: "generic" };
    const qrDataUrl = await QRCode.toDataURL(result.totpURI, {
      margin: 1,
      width: 220,
      color: { dark: "#011f42", light: "#ffffff" },
    });
    const secret = new URL(result.totpURI).searchParams.get("secret") ?? "";
    return { ok: true, qrDataUrl, secret, backupCodes: result.backupCodes };
  } catch (error) {
    return { ok: false, error: mapError(error) };
  }
}

/** Confirms enrolment (first code) or completes sign-in (second step); both are rate limited per IP. */
export async function verifyMySecondFactor(
  headers: Headers,
  raw: { code: unknown; method?: unknown },
): Promise<{ ok: true } | { ok: false; error: SecurityError }> {
  const parsed = z
    .object({ code, method: z.enum(["totp", "backup"]).default("totp") })
    .safeParse({ code: raw.code, method: raw.method ?? "totp" });
  if (!parsed.success) return { ok: false, error: "invalidCode" };
  if (!(await consumeAll([`customer-2fa:ip:${clientIp(headers)}`], RATE_LIMITS.twoFactor))) {
    return { ok: false, error: "tooMany" };
  }
  const value = parsed.data.code.replace(/\s+/g, "");
  try {
    if (parsed.data.method === "totp") await getAuth().api.verifyTOTP({ body: { code: value }, headers });
    else await getAuth().api.verifyBackupCode({ body: { code: value }, headers });
    return { ok: true };
  } catch (error) {
    const c = (error as { body?: { code?: string } })?.body?.code ?? "";
    if (c === "INVALID_TWO_FACTOR_COOKIE") return { ok: false, error: "expired" };
    if (c.startsWith("TOO_MANY") || authErrorKey(error) === "tooManyAttempts")
      return { ok: false, error: "tooMany" };
    return { ok: false, error: "invalidCode" };
  }
}

export async function disableMyTwoFactor(
  headers: Headers,
  raw: { password: unknown },
): Promise<{ ok: true } | { ok: false; error: SecurityError }> {
  const p = password.safeParse(raw.password);
  if (!p.success) return { ok: false, error: "invalidPassword" };
  try {
    await getAuth().api.disableTwoFactor({ body: { password: p.data }, headers });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: mapError(error) };
  }
}

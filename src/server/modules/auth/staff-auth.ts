import "server-only";
import QRCode from "qrcode";
import { z } from "zod";
import { db } from "@/server/db";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp, normalizeEmail } from "@/server/modules/security/request";
import { getAuth } from "./auth";
import { authErrorKey } from "./errors";

/** Staff sign-in and 2FA use cases for the (English) dashboard. */
export type StaffAuthResult = { ok: true; twoFactor?: boolean } | { ok: false; message: string };

const MESSAGES = {
  invalidCredentials: "The email address or password is not correct.",
  emailNotVerified: "This account is not active yet.",
  tooManyAttempts: "Too many attempts. Wait a few minutes and try again.",
  accountUnavailable: "This account is suspended. Contact a Super Administrator.",
  weakPassword: "This password appears in known data breaches. Choose another one.",
  passwordTooShort: "Use at least 10 characters.",
  invalidEmail: "Enter a valid email address.",
  nameRequired: "Enter your full name.",
  passwordRequired: "Enter your password.",
  generic: "Something went wrong. Please try again.",
  captcha: "Please complete the security check and try again.",
} as const;

export async function staffSignIn(
  raw: { email: unknown; password: unknown },
  headers: Headers,
): Promise<StaffAuthResult> {
  const parsed = z
    .object({ email: z.email().transform(normalizeEmail), password: z.string().min(1).max(128) })
    .safeParse(raw);
  if (!parsed.success) return { ok: false, message: MESSAGES.invalidCredentials };
  const { email, password } = parsed.data;
  if (
    !(await consumeAll(
      [`staff-signin:ip:${clientIp(headers)}`, `staff-signin:email:${email}`],
      RATE_LIMITS.signIn,
    ))
  ) {
    return { ok: false, message: MESSAGES.tooManyAttempts };
  }
  const user = await db.user.findUnique({ where: { email }, select: { kind: true } });
  if (user?.kind !== "STAFF") return { ok: false, message: MESSAGES.invalidCredentials };
  try {
    const result = await getAuth().api.signInEmail({ body: { email, password }, headers });
    return { ok: true, twoFactor: "twoFactorRedirect" in result && !!result.twoFactorRedirect };
  } catch (error) {
    return { ok: false, message: MESSAGES[authErrorKey(error)] };
  }
}

const code = z.string().trim().min(6).max(20);

/** Second step of sign-in: an authenticator code, or one of the single-use backup codes. */
export async function staffVerifySecondFactor(
  raw: { code: unknown; method: unknown },
  headers: Headers,
): Promise<StaffAuthResult> {
  const parsed = z.object({ code, method: z.enum(["totp", "backup"]) }).safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Enter the code from your authenticator app." };
  if (!(await consumeAll([`staff-2fa:ip:${clientIp(headers)}`], RATE_LIMITS.twoFactor))) {
    return { ok: false, message: MESSAGES.tooManyAttempts };
  }
  try {
    const value = parsed.data.code.replace(/\s+/g, "");
    if (parsed.data.method === "totp") await getAuth().api.verifyTOTP({ body: { code: value }, headers });
    else await getAuth().api.verifyBackupCode({ body: { code: value }, headers });
    return { ok: true };
  } catch (error) {
    const c = (error as { body?: { code?: string } })?.body?.code ?? "";
    if (c === "INVALID_TWO_FACTOR_COOKIE")
      return { ok: false, message: "Your sign-in expired. Start again." };
    if (c.startsWith("TOO_MANY") || authErrorKey(error) === "tooManyAttempts") {
      return { ok: false, message: MESSAGES.tooManyAttempts };
    }
    return { ok: false, message: "That code is not valid. Check your authenticator app and try again." };
  }
}

/** Starts enrolment: returns the authenticator QR code and backup codes. 2FA turns on after the first valid code. */
export async function beginTwoFactorSetup(
  raw: { password: unknown },
  headers: Headers,
): Promise<
  { ok: true; qrDataUrl: string; secret: string; backupCodes: string[] } | { ok: false; message: string }
> {
  const parsed = z.string().min(1).max(128).safeParse(raw.password);
  if (!parsed.success) return { ok: false, message: MESSAGES.passwordRequired };
  try {
    const result = await getAuth().api.enableTwoFactor({ body: { password: parsed.data }, headers });
    if (result.method !== "totp") return { ok: false, message: MESSAGES.generic };
    const qrDataUrl = await QRCode.toDataURL(result.totpURI, {
      margin: 1,
      width: 220,
      color: { dark: "#011f42", light: "#ffffff" },
    });
    const secret = new URL(result.totpURI).searchParams.get("secret") ?? "";
    return { ok: true, qrDataUrl, secret, backupCodes: result.backupCodes };
  } catch (error) {
    const key = authErrorKey(error);
    return {
      ok: false,
      message: key === "invalidCredentials" ? "That password is not correct." : MESSAGES[key],
    };
  }
}

export async function confirmTwoFactorSetup(
  raw: { code: unknown },
  headers: Headers,
): Promise<StaffAuthResult> {
  return staffVerifySecondFactor({ code: raw.code, method: "totp" }, headers);
}

export async function staffSignOut(headers: Headers) {
  await getAuth()
    .api.signOut({ headers })
    .catch(() => null);
}

export async function recentSignIns(userId: string, take = 10) {
  return db.loginEvent.findMany({
    where: { userId },
    orderBy: { at: "desc" },
    take,
    select: { id: true, at: true, success: true, reason: true, ipAddress: true, userAgent: true },
  });
}

/** Staff who turned two-step sign-in off on My account; the dashboard then stops asking them to set it up. */
const TWO_FACTOR_OFF_KEY = "security.twoFactorOff";

export async function twoFactorOptedOut(userId: string): Promise<boolean> {
  const row = await db.companySetting.findUnique({ where: { key: TWO_FACTOR_OFF_KEY } });
  return Array.isArray(row?.value) && (row.value as unknown[]).includes(userId);
}

async function setOptOut(userId: string, off: boolean) {
  const row = await db.companySetting.findUnique({ where: { key: TWO_FACTOR_OFF_KEY } });
  const ids = new Set(Array.isArray(row?.value) ? (row.value as string[]) : []);
  if (off) ids.add(userId);
  else ids.delete(userId);
  const value = [...ids];
  await db.companySetting.upsert({
    where: { key: TWO_FACTOR_OFF_KEY },
    create: { key: TWO_FACTOR_OFF_KEY, value },
    update: { value },
  });
}

/** Turns two-step sign-in off for the signed-in staff member after checking their password. */
export async function disableStaffTwoFactor(
  userId: string,
  raw: { password: unknown },
  headers: Headers,
): Promise<StaffAuthResult> {
  const parsed = z.string().min(1).max(128).safeParse(raw.password);
  if (!parsed.success) return { ok: false, message: MESSAGES.passwordRequired };
  if (!(await consumeAll([`staff-2fa:ip:${clientIp(headers)}`], RATE_LIMITS.twoFactor)))
    return { ok: false, message: MESSAGES.tooManyAttempts };
  try {
    await getAuth().api.disableTwoFactor({ body: { password: parsed.data }, headers });
  } catch {
    return { ok: false, message: "Your password is not correct." };
  }
  await setOptOut(userId, true);
  return { ok: true };
}

/** Called after 2FA is set up again, so the dashboard keeps asking for it. */
export async function clearTwoFactorOptOut(userId: string) {
  await setOptOut(userId, false);
}

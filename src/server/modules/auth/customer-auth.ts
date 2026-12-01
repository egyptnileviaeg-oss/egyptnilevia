import "server-only";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { describeUserAgent } from "@/lib/user-agent";
import { db } from "@/server/db";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp, normalizeEmail } from "@/server/modules/security/request";
import { getAuth } from "./auth";
import { authErrorKey, type AuthErrorKey } from "./errors";

/**
 * Customer account use cases behind the localized auth pages. Server actions call these with the
 * request headers; every function applies its own rate limit before touching Better Auth.
 */
export type AuthResult = { ok: true; twoFactor?: boolean } | { ok: false; error: AuthErrorKey };

const email = z.email().max(254).transform(normalizeEmail);
const password = z.string().min(1).max(128);

async function userKind(emailValue: string) {
  const user = await db.user.findUnique({ where: { email: emailValue }, select: { kind: true } });
  return user?.kind ?? null;
}

/** Where the confirmation link lands; the same for the sign-up email and the one re-sent at sign-in. */
const verifiedCallback = (locale: Locale) => `/${locale}/customer?verified=1`;

export async function customerSignIn(
  raw: { email: unknown; password: unknown },
  locale: Locale,
  headers: Headers,
): Promise<AuthResult> {
  const parsed = z.object({ email, password }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalidCredentials" };
  const { email: e, password: p } = parsed.data;
  const ip = clientIp(headers);
  if (!(await consumeAll([`signin:ip:${ip}`, `signin:email:${e}`], RATE_LIMITS.signIn))) {
    return { ok: false, error: "tooManyAttempts" };
  }
  // Staff use the dashboard sign-in (with 2FA); here a staff email behaves like an unknown one.
  if ((await userKind(e)) === "STAFF") return { ok: false, error: "invalidCredentials" };
  try {
    const result = await getAuth().api.signInEmail({
      body: { email: e, password: p, callbackURL: verifiedCallback(locale) },
      headers,
    });
    // Customers who turned on two-step sign-in finish with a code (`/login/verify`).
    return { ok: true, twoFactor: "twoFactorRedirect" in result && !!result.twoFactorRedirect };
  } catch (error) {
    return { ok: false, error: authErrorKey(error) };
  }
}

export async function customerSignUp(
  raw: { name: unknown; email: unknown; password: unknown },
  locale: Locale,
  headers: Headers,
): Promise<AuthResult & { email?: string }> {
  const parsed = z
    .object({ name: z.string().trim().min(2).max(120), email, password: z.string().min(10).max(128) })
    .safeParse(raw);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      ok: false,
      error: field === "name" ? "nameRequired" : field === "email" ? "invalidEmail" : "passwordTooShort",
    };
  }
  const { name, email: e, password: p } = parsed.data;
  if (!(await consumeAll([`signup:ip:${clientIp(headers)}`], RATE_LIMITS.signUp))) {
    return { ok: false, error: "tooManyAttempts" };
  }
  try {
    await getAuth().api.signUpEmail({
      body: {
        name,
        email: e,
        password: p,
        preferredLocale: locale,
        callbackURL: verifiedCallback(locale),
      },
      headers,
    });
  } catch (error) {
    const code = (error as { body?: { code?: string } })?.body?.code ?? "";
    // Do not reveal whether an email is registered: an existing account gets the same "check your inbox" answer.
    if (!code.startsWith("USER_ALREADY_EXISTS")) return { ok: false, error: authErrorKey(error) };
  }
  return { ok: true, email: e };
}

export async function requestPasswordReset(raw: { email: unknown }, redirectTo: string, headers: Headers) {
  const parsed = email.safeParse(raw.email);
  if (!parsed.success) return { ok: false as const, error: "invalidEmail" as const };
  const ok = await consumeAll(
    [`reset:ip:${clientIp(headers)}`, `reset:email:${parsed.data}`],
    RATE_LIMITS.passwordReset,
  );
  if (!ok) return { ok: false as const, error: "tooManyAttempts" as const };
  // Same answer whether or not the account exists.
  await getAuth()
    .api.requestPasswordReset({ body: { email: parsed.data, redirectTo }, headers })
    .catch(() => null);
  return { ok: true as const, email: parsed.data };
}

export async function resetPassword(raw: { token: unknown; password: unknown }): Promise<AuthResult> {
  const parsed = z
    .object({ token: z.string().min(10).max(200), password: z.string().min(10).max(128) })
    .safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.path[0] === "token" ? "generic" : "passwordTooShort" };
  }
  try {
    await getAuth().api.resetPassword({
      body: { token: parsed.data.token, newPassword: parsed.data.password },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorKey(error) };
  }
}

export type DeviceSession = {
  id: string;
  current: boolean;
  createdAt: Date;
  expiresAt: Date;
  device: { browser: string; os: string } | null;
};

/** The signed-in user's own sessions (Better Auth scopes the query to the session's user). */
export async function listMySessions(headers: Headers, currentToken: string): Promise<DeviceSession[]> {
  const sessions = await getAuth().api.listSessions({ headers });
  return sessions
    .map((s) => ({
      id: s.id,
      current: s.token === currentToken,
      createdAt: new Date(s.createdAt),
      expiresAt: new Date(s.expiresAt),
      device: describeUserAgent(s.userAgent),
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.createdAt.getTime() - a.createdAt.getTime());
}

/** Revokes one of the caller's own sessions by id. Tokens never leave the server. */
export async function revokeMySession(headers: Headers, sessionId: string): Promise<void> {
  const sessions = await getAuth().api.listSessions({ headers });
  const target = sessions.find((s) => s.id === sessionId);
  if (target) await getAuth().api.revokeSession({ body: { token: target.token }, headers });
}

export async function revokeMyOtherSessions(headers: Headers): Promise<void> {
  await getAuth().api.revokeOtherSessions({ headers });
}

export async function signOut(headers: Headers): Promise<void> {
  await getAuth()
    .api.signOut({ headers })
    .catch(() => null);
}

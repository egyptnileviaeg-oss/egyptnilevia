import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { db } from "@/server/db";
import { getAuth } from "@/server/modules/auth/auth";
import { memoryOutbox } from "@/server/modules/email/mailer";

export const auth = () => getAuth();
export const PASSWORD = "correct-horse-battery-staple";

let counter = 0;
export function uniqueEmail(prefix = "user") {
  counter += 1;
  return `${prefix}.${Date.now().toString(36)}.${counter}@example.test`;
}

/** Turns Set-Cookie headers of a response into a request `cookie` header (merging with earlier cookies). */
export function withCookies(res: Response, previous?: Headers): Headers {
  const jar = new Map<string, string>();
  for (const part of previous?.get("cookie")?.split("; ") ?? []) {
    const [k, ...v] = part.split("=");
    if (k) jar.set(k, v.join("="));
  }
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(";");
    const [k, ...v] = pair.split("=");
    const value = v.join("=");
    if (!value || /max-age=0/i.test(line)) jar.delete(k);
    else jar.set(k, value);
  }
  const headers = new Headers({ "x-forwarded-for": "203.0.113.10", "user-agent": "vitest" });
  headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  return headers;
}

export function lastEmailTo(email: string) {
  const found = [...memoryOutbox].reverse().find((m) => m.to === email);
  if (!found) throw new Error(`No email sent to ${email}`);
  return found;
}

export function linkIn(text: string, pattern: RegExp): string {
  const url = text.split(/\s+/).find((w) => pattern.test(w));
  if (!url) throw new Error(`No link matching ${pattern}`);
  return url;
}

export async function signUpAndVerify(email = uniqueEmail("customer"), password = PASSWORD) {
  await auth().api.signUpEmail({ body: { name: "Test Customer", email, password, preferredLocale: "de" } });
  const link = new URL(linkIn(lastEmailTo(email).text, /verify-email/));
  await auth().api.verifyEmail({ query: { token: link.searchParams.get("token")! } });
  return email;
}

export async function signIn(email: string, password = PASSWORD) {
  const res = await auth()
    .api.signInEmail({
      body: { email, password },
      headers: new Headers({ "x-forwarded-for": "203.0.113.10", "user-agent": "vitest" }),
      asResponse: true,
    })
    // Errors thrown by hooks surface as exceptions on direct API calls; map them to the HTTP response shape.
    .catch((e: { statusCode?: number; body?: unknown }) => {
      if (!e.statusCode) throw e;
      return new Response(JSON.stringify(e.body ?? {}), { status: e.statusCode });
    });
  return {
    res,
    body: (await res
      .clone()
      .json()
      .catch(() => null)) as Record<string, unknown> | null,
    headers: withCookies(res),
  };
}

/** Current TOTP code for a user, read from the encrypted secret the way an authenticator app would compute it. */
export async function totpFromUri(totpURI: string) {
  const secret = new URL(totpURI).searchParams.get("secret")!;
  const raw = new TextDecoder().decode(base32.decode(secret));
  return createOTP(raw, { digits: 6, period: 30 }).totp();
}

export async function resetDatabaseRows() {
  memoryOutbox.length = 0;
  await db.session.deleteMany();
  await db.loginEvent.deleteMany();
  await db.rateLimitBucket.deleteMany();
}

/** Creates an ACTIVE staff member with the given system roles through the real invitation flow. */
export async function makeStaff(roleKeys: string[], options: { twoFactor?: boolean; email?: string } = {}) {
  const { acceptInvitation, createSuperAdminInvitation } =
    await import("@/server/modules/staff/staff-service");
  const { loadStaffActor } = await import("@/server/modules/rbac/authorize");
  const email = options.email ?? uniqueEmail("staff");
  const { url } = await createSuperAdminInvitation(email);
  const token = url.split("/").pop()!;
  const { userId } = await acceptInvitation({ token, name: "Staff Member", password: PASSWORD });
  const roles = await db.role.findMany({ where: { key: { in: roleKeys } } });
  await db.staffRole.deleteMany({ where: { staffId: userId } });
  await db.staffRole.createMany({ data: roles.map((r) => ({ staffId: userId, roleId: r.id })) });
  if (options.twoFactor !== false)
    await db.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
  const actor = await loadStaffActor(userId);
  if (!actor) throw new Error("staff actor not loaded");
  return { userId, email, actor };
}

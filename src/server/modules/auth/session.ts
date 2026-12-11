import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { loadStaffActor, type StaffActor } from "@/server/modules/rbac/authorize";
import { clientIp } from "@/server/modules/security/request";
import { getAuth, STAFF_SESSION_SECONDS } from "./auth";
import { twoFactorOptedOut } from "./staff-auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  kind: "CUSTOMER" | "STAFF";
  preferredLocale: string;
  twoFactorEnabled: boolean;
};

/** One session lookup per request, shared by layouts and pages. */
export const getSession = cache(async function getSession() {
  // Read the request first: it marks the render as dynamic before any secret or database is touched.
  const requestHeaders = await headers();
  const result = await getAuth().api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const u = result.user as typeof result.user & Partial<SessionUser>;
  const user: SessionUser = {
    id: u.id,
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    kind: u.kind === "STAFF" ? "STAFF" : "CUSTOMER",
    preferredLocale: String(u.preferredLocale ?? "en"),
    twoFactorEnabled: !!u.twoFactorEnabled,
  };
  return { session: result.session, user };
});

/** Customer pages: signed-in customers only; others go to sign-in (and back afterwards). */
export async function requireCustomer(locale: Locale, returnTo: string) {
  const s = await getSession();
  if (!s || s.user.kind !== "CUSTOMER") {
    redirect(`/${locale}/login?next=${encodeURIComponent(returnTo)}`);
  }
  return s;
}

/**
 * Dashboard pages: an active staff member whose session is younger than 12 hours.
 * Until 2FA is set up, only the 2FA setup page is reachable (`allowWithoutTwoFactor`).
 */
/**
 * The signed-in staff member for route handlers, or null (no redirects). Applies the same checks as
 * `requireStaff`: an active staff account with 2FA and a session younger than the staff limit.
 */
export async function currentStaffActor(): Promise<StaffActor | null> {
  const s = await getSession();
  if (!s || s.user.kind !== "STAFF") return null;
  if (Date.now() - new Date(s.session.createdAt).getTime() > STAFF_SESSION_SECONDS * 1000) return null;
  const actor = await loadStaffActor(s.user.id);
  if (!actor || (!actor.twoFactorEnabled && !(await twoFactorOptedOut(actor.userId)))) return null;
  return { ...actor, ipAddress: clientIp(await headers()) };
}

export async function requireStaff(options: { allowWithoutTwoFactor?: boolean } = {}): Promise<{
  actor: StaffActor;
  sessionToken: string;
}> {
  const s = await getSession();
  if (!s || s.user.kind !== "STAFF") redirect("/dashboard/sign-in");
  const age = Date.now() - new Date(s.session.createdAt).getTime();
  if (age > STAFF_SESSION_SECONDS * 1000) {
    await getAuth().api.revokeSession({ body: { token: s.session.token }, headers: await headers() });
    redirect("/dashboard/sign-in?expired=1");
  }
  const actor = await loadStaffActor(s.user.id);
  if (!actor) redirect("/dashboard/sign-in");
  if (!actor.twoFactorEnabled && !options.allowWithoutTwoFactor && !(await twoFactorOptedOut(actor.userId)))
    redirect("/dashboard/setup-2fa");
  return { actor: { ...actor, ipAddress: clientIp(await headers()) }, sessionToken: s.session.token };
}

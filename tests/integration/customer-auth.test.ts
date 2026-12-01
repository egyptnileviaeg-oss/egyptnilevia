import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { LOCKOUT } from "@/server/modules/auth/auth";
import {
  PASSWORD,
  auth,
  lastEmailTo,
  linkIn,
  resetDatabaseRows,
  signIn,
  signUpAndVerify,
  uniqueEmail,
} from "../support/auth-helpers";

describe("customer accounts", () => {
  beforeEach(resetDatabaseRows);

  it("signs up as a customer with a profile, a localized verification email and no session", async () => {
    const email = uniqueEmail("signup");
    const result = await auth().api.signUpEmail({
      body: { name: "Layla", email: email.toUpperCase(), password: PASSWORD, preferredLocale: "ar" },
    });
    expect(result.token).toBeNull(); // no auto sign-in before verification
    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { customer: true } });
    expect(user.kind).toBe("CUSTOMER");
    expect(user.emailVerified).toBe(false);
    expect(user.customer).not.toBeNull();
    const mail = lastEmailTo(email);
    expect(mail.subject).toBe("تأكيد عنوان بريدك الإلكتروني");
    expect(mail.html).toContain('dir="rtl"');
    const log = await db.emailLog.findFirstOrThrow({ where: { to: email }, orderBy: { createdAt: "desc" } });
    expect(log.status).toBe("SENT");
  });

  it("cannot choose its own kind or status at sign-up", async () => {
    const email = uniqueEmail("escalate");
    await auth()
      .api.signUpEmail({
        body: { name: "Mallory", email, password: PASSWORD, kind: "STAFF", status: "ACTIVE" } as never,
      })
      .catch(() => null);
    const user = await db.user.findUnique({ where: { email } });
    expect(user?.kind ?? "CUSTOMER").toBe("CUSTOMER");
  });

  it("rejects short passwords", async () => {
    await expect(
      auth().api.signUpEmail({ body: { name: "Short", email: uniqueEmail("short"), password: "123456789" } }),
    ).rejects.toThrow();
  });

  it("blocks sign-in until the email is verified, then signs in", async () => {
    const email = uniqueEmail("verify");
    await auth().api.signUpEmail({ body: { name: "Omar", email, password: PASSWORD } });
    const blocked = await signIn(email);
    expect(blocked.res.status).toBe(403);

    const link = new URL(linkIn(lastEmailTo(email).text, /verify-email/));
    await auth().api.verifyEmail({ query: { token: link.searchParams.get("token")! } });
    const ok = await signIn(email);
    expect(ok.res.status).toBe(200);
    const session = await auth().api.getSession({ headers: ok.headers });
    expect(session?.user.email).toBe(email);

    const events = await db.loginEvent.findMany({ where: { email }, orderBy: { at: "asc" } });
    expect(events.map((e) => e.success)).toEqual([false, true]);
  });

  it("rejects a wrong password without revealing whether the account exists", async () => {
    const email = await signUpAndVerify();
    const wrong = await signIn(email, "not-the-password");
    const missing = await signIn(uniqueEmail("nobody"), "not-the-password");
    expect(wrong.res.status).toBe(401);
    expect(missing.res.status).toBe(401);
    expect(wrong.body?.code).toBe(missing.body?.code);
  });

  it(`locks the account after ${LOCKOUT.failures} failed attempts`, async () => {
    const email = await signUpAndVerify();
    for (let i = 0; i < LOCKOUT.failures; i++) await signIn(email, "wrong-password-123");
    const locked = await signIn(email);
    expect(locked.res.status).toBe(429);
    expect(locked.body?.code).toBe("ACCOUNT_LOCKED");
  });

  it("resets the password through the emailed link and revokes existing sessions", async () => {
    const email = await signUpAndVerify();
    const first = await signIn(email);
    expect(await auth().api.getSession({ headers: first.headers })).not.toBeNull();

    await auth().api.requestPasswordReset({ body: { email, redirectTo: "/de/account/reset-password" } });
    const mail = lastEmailTo(email);
    expect(mail.subject).toBe("Passwort zurücksetzen");
    const token = new URL(linkIn(mail.text, /reset-password/)).pathname.split("/").pop()!;
    await auth().api.resetPassword({ body: { token, newPassword: "a-brand-new-password" } });

    expect(await auth().api.getSession({ headers: first.headers })).toBeNull();
    expect((await signIn(email)).res.status).toBe(401);
    expect((await signIn(email, "a-brand-new-password")).res.status).toBe(200);
  });

  it("lists only the customer's own sessions and cannot revoke someone else's", async () => {
    const alice = await signUpAndVerify();
    const bob = await signUpAndVerify();
    const a1 = await signIn(alice);
    const a2 = await signIn(alice);
    const b1 = await signIn(bob);

    // Verification signs the customer in once, then two explicit sign-ins.
    const aliceSessions = await auth().api.listSessions({ headers: a1.headers });
    expect(aliceSessions).toHaveLength(3);
    const aliceUser = await db.user.findUniqueOrThrow({ where: { email: alice } });
    expect(aliceSessions.every((s) => s.userId === aliceUser.id)).toBe(true);

    const bobSession = await auth().api.getSession({ headers: b1.headers });
    await auth()
      .api.revokeSession({ body: { token: bobSession!.session.token }, headers: a1.headers })
      .catch(() => null);
    expect(await auth().api.getSession({ headers: b1.headers })).not.toBeNull();

    await auth().api.revokeOtherSessions({ headers: a1.headers });
    expect(await auth().api.getSession({ headers: a2.headers })).toBeNull();
    expect(await auth().api.getSession({ headers: a1.headers })).not.toBeNull();
  });

  it("signs out", async () => {
    const email = await signUpAndVerify();
    const s = await signIn(email);
    await auth().api.signOut({ headers: s.headers });
    expect(await auth().api.getSession({ headers: s.headers })).toBeNull();
  });
});

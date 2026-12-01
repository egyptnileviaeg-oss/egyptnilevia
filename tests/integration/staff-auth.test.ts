import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { STAFF_SESSION_SECONDS } from "@/server/modules/auth/auth";
import { AuthorizationError, authorize, loadStaffActor } from "@/server/modules/rbac/authorize";
import {
  acceptInvitation,
  findOpenInvitation,
  inviteStaff,
  reactivateStaff,
  suspendStaff,
} from "@/server/modules/staff/staff-service";
import {
  PASSWORD,
  auth,
  lastEmailTo,
  linkIn,
  makeStaff,
  resetDatabaseRows,
  signIn,
  signUpAndVerify,
  totpFromUri,
  uniqueEmail,
  withCookies,
} from "../support/auth-helpers";

describe("staff invitations and two-factor authentication", () => {
  beforeEach(resetDatabaseRows);

  it("invites by email, accepts once, and creates a verified staff account with the chosen roles", async () => {
    const { actor } = await makeStaff(["admin"]);
    const role = await db.role.findUniqueOrThrow({ where: { key: "booking_manager" } });
    const email = uniqueEmail("invitee");
    await inviteStaff(actor, { email, name: "Nour", roleIds: [role.id] });

    const mail = lastEmailTo(email);
    expect(mail.subject).toContain("invitation");
    const token = linkIn(mail.text, /\/dashboard\/invite\//)
      .split("/")
      .pop()!;
    expect(await findOpenInvitation(token)).toEqual({ email, name: "Nour" });

    const { userId } = await acceptInvitation({ token, name: "Nour Hassan", password: PASSWORD });
    await expect(acceptInvitation({ token, name: "Again", password: PASSWORD })).rejects.toThrow(
      /invalid|used/,
    );
    expect(await findOpenInvitation(token)).toBeNull();

    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      include: { staff: { include: { roles: { include: { role: true } } } } },
    });
    expect(user.kind).toBe("STAFF");
    expect(user.emailVerified).toBe(true);
    expect(user.staff?.roles.map((r) => r.role.key)).toEqual(["booking_manager"]);
    const stored = await db.staffInvitation.findFirstOrThrow({ where: { email } });
    expect(stored.tokenHash).not.toContain(token); // only the hash is stored
    expect(await db.auditLog.count({ where: { action: "staff.invite", entityId: stored.id } })).toBe(1);
  });

  it("rejects an expired invitation", async () => {
    const { actor } = await makeStaff(["admin"]);
    const role = await db.role.findUniqueOrThrow({ where: { key: "read_only" } });
    const email = uniqueEmail("late");
    await inviteStaff(actor, { email, roleIds: [role.id] });
    await db.staffInvitation.updateMany({
      where: { email },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const token = linkIn(lastEmailTo(email).text, /\/dashboard\/invite\//)
      .split("/")
      .pop()!;
    await expect(acceptInvitation({ token, name: "Late", password: PASSWORD })).rejects.toThrow(/expired/);
  });

  it("refuses to invite an email that already has a customer account", async () => {
    const { actor } = await makeStaff(["admin"]);
    const customer = await signUpAndVerify();
    const role = await db.role.findUniqueOrThrow({ where: { key: "read_only" } });
    await expect(inviteStaff(actor, { email: customer, roleIds: [role.id] })).rejects.toThrow(
      /already has an account/,
    );
  });

  it("blocks every permission until 2FA is set up, then requires a TOTP code at each sign-in", async () => {
    const { email, userId } = await makeStaff(["operations_manager"], { twoFactor: false });

    const first = await signIn(email);
    expect(first.res.status).toBe(200);
    const session = await auth().api.getSession({ headers: first.headers });
    const ageMs = new Date(session!.session.expiresAt).getTime() - Date.now();
    expect(ageMs).toBeLessThanOrEqual(STAFF_SESSION_SECONDS * 1000);
    expect(ageMs).toBeGreaterThan(STAFF_SESSION_SECONDS * 1000 - 60_000);

    const before = await loadStaffActor(userId);
    expect(() => authorize(before, "booking:view")).toThrow(AuthorizationError);

    const enabled = await auth().api.enableTwoFactor({
      body: { password: PASSWORD },
      headers: first.headers,
    });
    if (enabled.method !== "totp") throw new Error("expected TOTP enrolment");
    expect(enabled.backupCodes).toHaveLength(10);
    await auth().api.verifyTOTP({
      body: { code: await totpFromUri(enabled.totpURI) },
      headers: first.headers,
    });
    const after = await loadStaffActor(userId);
    expect(after?.twoFactorEnabled).toBe(true);
    expect(() => authorize(after, "booking:view")).not.toThrow();

    await auth().api.signOut({ headers: first.headers });
    const second = await signIn(email);
    expect(second.body?.twoFactorRedirect).toBe(true);
    expect(await auth().api.getSession({ headers: second.headers })).toBeNull();

    await expect(
      auth().api.verifyTOTP({ body: { code: "000000" }, headers: second.headers }),
    ).rejects.toThrow();
    const verified = await auth().api.verifyTOTP({
      body: { code: await totpFromUri(enabled.totpURI) },
      headers: second.headers,
      asResponse: true,
    });
    expect(verified.status).toBe(200);
    const full = withCookies(verified, second.headers);
    expect((await auth().api.getSession({ headers: full }))?.user.email).toBe(email);
  });

  it("suspension revokes all sessions and blocks sign-in until reactivated", async () => {
    const { actor } = await makeStaff(["admin"]);
    const target = await makeStaff(["read_only"], { twoFactor: false });
    const s = await signIn(target.email);
    expect(await auth().api.getSession({ headers: s.headers })).not.toBeNull();

    await suspendStaff(actor, target.userId);
    expect(await auth().api.getSession({ headers: s.headers })).toBeNull();
    expect((await signIn(target.email)).res.status).toBe(403);

    await reactivateStaff(actor, target.userId);
    expect((await signIn(target.email)).res.status).toBe(200);
  });

  it("records failed staff sign-ins in the login history", async () => {
    const { email, userId } = await makeStaff(["read_only"]);
    await signIn(email, "wrong-password-xyz");
    const events = await db.loginEvent.findMany({ where: { email } });
    expect(events).toHaveLength(1);
    expect(events[0].success).toBe(false);
    expect(events[0].ipAddress).toBe("203.0.113.10");
    expect(userId).toBeTruthy();
  });
});

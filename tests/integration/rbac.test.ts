import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AuthorizationError, authorize, loadStaffActor } from "@/server/modules/rbac/authorize";
import { SYSTEM_ROLES } from "@/server/modules/rbac/permissions";
import {
  inviteStaff,
  listAssignableRoles,
  listStaff,
  setStaffRoles,
  suspendStaff,
  updateRolePermissions,
} from "@/server/modules/staff/staff-service";
import { makeStaff, resetDatabaseRows, signUpAndVerify, uniqueEmail } from "../support/auth-helpers";

const roleId = async (key: string) => (await db.role.findUniqueOrThrow({ where: { key } })).id;

describe("roles and permissions", () => {
  beforeEach(resetDatabaseRows);

  it("seeds the 12 system roles with their default permissions", async () => {
    const roles = await db.role.findMany({ where: { isSystem: true }, include: { permissions: true } });
    expect(roles.map((r) => r.key).sort()).toEqual(SYSTEM_ROLES.map((r) => r.key).sort());
    const accountant = roles.find((r) => r.key === "accountant")!.permissions.map((p) => p.permission);
    expect(accountant).toContain("payment:view");
    expect(accountant).not.toContain("payment:verify");
    expect(accountant).not.toContain("payment:refund");
    const readOnly = roles.find((r) => r.key === "read_only")!.permissions.map((p) => p.permission);
    expect(readOnly.every((p) => p.endsWith(":view"))).toBe(true);
    expect(readOnly.some((p) => /^(payment|finance|staff|settings|audit)/.test(p))).toBe(false);
  });

  it("denies services to roles without the permission", async () => {
    const { actor } = await makeStaff(["customer_support"]);
    await expect(listStaff(actor)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      inviteStaff(actor, { email: uniqueEmail(), roleIds: [await roleId("read_only")] }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    expect(() => authorize(actor, "payment:refund")).toThrow(AuthorizationError);
    expect(() => authorize(actor, "enquiry:view")).not.toThrow();
  });

  it("treats customers as having no staff permissions", async () => {
    const email = await signUpAndVerify();
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const actor = await loadStaffActor(user.id);
    expect(actor).toBeNull();
    expect(() => authorize(actor, "dashboard:view")).toThrow(AuthorizationError);
    await expect(listStaff(actor)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("prevents privilege escalation when assigning roles or editing permissions", async () => {
    const { actor: admin } = await makeStaff(["admin"]);
    // Administrators lack security:manage, so they cannot hand out the Super Administrator role…
    await expect(
      inviteStaff(admin, { email: uniqueEmail(), roleIds: [await roleId("super_admin")] }),
    ).rejects.toThrow(/Super Administrator/);
    // …or add permissions they do not hold to a role.
    await expect(
      updateRolePermissions(admin, await roleId("read_only"), ["dashboard:view", "security:manage"]),
    ).rejects.toThrow(/permissions you hold/);
    await expect(
      updateRolePermissions(admin, await roleId("super_admin"), ["dashboard:view"]),
    ).rejects.toThrow();
    expect((await listAssignableRoles(admin)).some((r) => r.key === "super_admin")).toBe(false);

    // A Booking Manager with staff:create (granted by a super admin) still cannot invite a Finance Manager.
    const { actor: superAdmin } = await makeStaff(["super_admin"]);
    await updateRolePermissions(superAdmin, await roleId("booking_manager"), [
      ...SYSTEM_ROLES.find((r) => r.key === "booking_manager")!.permissions.map(String),
      "staff:create",
    ]);
    const { userId } = await makeStaff(["booking_manager"]);
    const manager = await loadStaffActor(userId);
    await expect(
      inviteStaff(manager, { email: uniqueEmail(), roleIds: [await roleId("finance_manager")] }),
    ).rejects.toThrow(/permissions you hold/);
    expect(await db.auditLog.count({ where: { action: "role.update_permissions" } })).toBeGreaterThan(0);
  });

  it("protects the last Super Administrator", async () => {
    await db.staffRole.deleteMany({ where: { role: { key: "super_admin" } } });
    const { actor: superAdmin } = await makeStaff(["super_admin"]);
    const { actor: other } = await makeStaff(["super_admin"]);
    await suspendStaff(superAdmin, other.userId); // allowed: one remains
    await expect(suspendStaff(other, superAdmin.userId)).rejects.toThrow(); // suspended actor has no access
    const { actor: admin } = await makeStaff(["admin"]);
    await expect(suspendStaff(admin, superAdmin.userId)).rejects.toThrow(/Super Administrator/);
    await expect(setStaffRoles(superAdmin, superAdmin.userId, [await roleId("admin")])).rejects.toThrow(
      /last Super/,
    );
    await expect(suspendStaff(superAdmin, superAdmin.userId)).rejects.toThrow(/own account/);
  });

  it("applies role changes on the next request and audits them", async () => {
    const { actor: admin } = await makeStaff(["admin"]);
    const target = await makeStaff(["read_only"]);
    expect(() => authorize(target.actor, "booking:confirm")).toThrow();
    await setStaffRoles(admin, target.userId, [await roleId("booking_manager")]);
    const reloaded = await loadStaffActor(target.userId);
    expect(() => authorize(reloaded, "booking:confirm")).not.toThrow();
    const entry = await db.auditLog.findFirstOrThrow({
      where: { action: "staff.set_roles", entityId: target.userId },
    });
    expect(entry.actorId).toBe(admin.userId);
    expect(entry.before).toEqual({ roles: ["read_only"] });
    expect(entry.after).toEqual({ roles: ["booking_manager"] });
  });
});

import "server-only";
import { hashPassword } from "better-auth/crypto";
import { isPasswordCompromised } from "better-auth/plugins/haveibeenpwned";
import { z } from "zod";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { audit } from "@/server/modules/audit/audit";
import { queueEmail } from "@/server/modules/email/outbox";
import { renderStaffInvitation } from "@/server/modules/email/templates";
import { authorize, AuthorizationError, canGrantAll, type StaffActor } from "@/server/modules/rbac/authorize";
import { isPermission, SUPER_ADMIN_ROLE_KEY } from "@/server/modules/rbac/permissions";
import { hashToken, newToken } from "@/server/modules/security/tokens";
import { normalizeEmail } from "@/server/modules/security/request";

export const INVITATION_HOURS = 72;

/** Business-rule failures shown to staff as-is. */
export class StaffError extends Error {
  constructor(
    public readonly code:
      | "EMAIL_IN_USE"
      | "INVALID_ROLES"
      | "INVITATION_INVALID"
      | "WEAK_PASSWORD"
      | "LAST_SUPER_ADMIN"
      | "SELF_ACTION"
      | "NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "StaffError";
  }
}

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use at most 128 characters.");

const inviteSchema = z.object({
  email: z.email().max(254).transform(normalizeEmail),
  name: z.string().trim().max(120).optional(),
  roleIds: z.array(z.string().min(1)).min(1, "Choose at least one role."),
});

async function rolesWithGrants(roleIds: string[]) {
  const roles = await db.role.findMany({ where: { id: { in: roleIds } }, include: { permissions: true } });
  if (roles.length !== new Set(roleIds).size)
    throw new StaffError("INVALID_ROLES", "One of the roles no longer exists.");
  return roles;
}

/** The actor must hold every permission of every role they hand out; only a Super Administrator can create another. */
function assertCanAssign(actor: StaffActor, roles: Awaited<ReturnType<typeof rolesWithGrants>>) {
  if (roles.some((r) => r.key === SUPER_ADMIN_ROLE_KEY) && !actor.isSuperAdmin) {
    throw new AuthorizationError("FORBIDDEN", "Only a Super Administrator can assign that role.");
  }
  if (
    !canGrantAll(
      actor,
      roles.flatMap((r) => r.permissions.map((p) => p.permission)),
    )
  ) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You can only assign roles whose permissions you hold yourself.",
    );
  }
}

async function createInvitation(input: {
  email: string;
  name?: string;
  roleIds: string[];
  invitedBy: StaffActor | null;
}) {
  const existing = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) {
    throw new StaffError(
      "EMAIL_IN_USE",
      "This email already has an account. Staff need their own work email.",
    );
  }
  const token = newToken();
  const invitation = await db.$transaction(async (tx) => {
    // A new invitation replaces any earlier open one for the same email.
    await tx.staffInvitation.updateMany({
      where: { email: input.email, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const created = await tx.staffInvitation.create({
      data: {
        email: input.email,
        name: input.name || null,
        roleIds: input.roleIds,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + INVITATION_HOURS * 3600 * 1000),
        invitedById: input.invitedBy?.userId ?? null,
      },
    });
    await audit(
      {
        actorId: input.invitedBy?.userId ?? null,
        action: "staff.invite",
        entityType: "StaffInvitation",
        entityId: created.id,
        after: { email: input.email, roleIds: input.roleIds },
        ipAddress: input.invitedBy?.ipAddress,
      },
      tx,
    );
    return created;
  });
  const url = new URL(`/dashboard/invite/${token}`, env().APP_URL).toString();
  const mail = renderStaffInvitation({
    inviterName: input.invitedBy?.name ?? null,
    url,
    hours: INVITATION_HOURS,
  });
  await queueEmail({ to: input.email, templateKey: "staff.invitation", ...mail });
  return { invitationId: invitation.id, url };
}

export async function inviteStaff(actor: StaffActor | null, raw: unknown) {
  authorize(actor, "staff:create");
  const input = inviteSchema.parse(raw);
  assertCanAssign(actor, await rolesWithGrants(input.roleIds));
  const { invitationId, url } = await createInvitation({ ...input, invitedBy: actor });
  return { invitationId, url };
}

/**
 * "Add new staff" (D-067): the same secure flow as an invitation, with the person's name required.
 * The account is created when they open the one-time link and choose their own password and two-step
 * sign-in; the link is emailed and also returned so the administrator can share it directly.
 */
export async function addStaffMember(actor: StaffActor | null, raw: unknown) {
  const input = inviteSchema.extend({ name: z.string().trim().min(2, "Enter the person's name.").max(120) }).parse(raw);
  return inviteStaff(actor, input);
}

/**
 * Bootstrap only (`npm run staff:create-super-admin`): runs from the server shell, never from a request.
 * Returns the one-time link so it can be printed when SMTP is not configured yet.
 */
export async function createSuperAdminInvitation(emailRaw: string) {
  const email = z.email().parse(normalizeEmail(emailRaw));
  const role = await db.role.findUnique({ where: { key: SUPER_ADMIN_ROLE_KEY } });
  if (!role) throw new StaffError("INVALID_ROLES", "Run the database seed first (npm run db:seed).");
  return createInvitation({ email, roleIds: [role.id], invitedBy: null });
}

/** Public: shows who the invitation is for, without consuming it. */
export async function findOpenInvitation(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const inv = await db.staffInvitation.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date()) return null;
  return { email: inv.email, name: inv.name ?? "" };
}

const acceptSchema = z.object({
  token: z.string().min(20).max(100),
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  password: passwordSchema,
});

/** Creates the staff account (verified email, credential password, roles). 2FA setup follows at first sign-in. */
export async function acceptInvitation(raw: unknown): Promise<{ userId: string; email: string }> {
  const input = acceptSchema.parse(raw);
  if (env().AUTH_CHECK_BREACHED_PASSWORDS && (await isPasswordCompromised(input.password))) {
    throw new StaffError(
      "WEAK_PASSWORD",
      "This password appears in known data breaches. Choose another one.",
    );
  }
  // Better Auth's default hasher, called directly: the hasher on the auth context is wrapped by the
  // Have I Been Pwned plugin, which only works inside a Better Auth request (the check is done above).
  const passwordHash = await hashPassword(input.password);
  const tokenHash = hashToken(input.token);

  return db.$transaction(async (tx) => {
    const inv = await tx.staffInvitation.findUnique({ where: { tokenHash } });
    if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date()) {
      throw new StaffError("INVITATION_INVALID", "This invitation link is invalid or has expired.");
    }
    // Single use even under concurrent submits: only one request can flip acceptedAt.
    const claimed = await tx.staffInvitation.updateMany({
      where: { id: inv.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count !== 1)
      throw new StaffError("INVITATION_INVALID", "This invitation has already been used.");
    if (await tx.user.findUnique({ where: { email: inv.email }, select: { id: true } })) {
      throw new StaffError("EMAIL_IN_USE", "This email already has an account.");
    }
    const roleIds = z.array(z.string()).parse(inv.roleIds);
    const existingRoles = await tx.role.findMany({ where: { id: { in: roleIds } }, select: { id: true } });
    const user = await tx.user.create({
      data: { email: inv.email, name: input.name, kind: "STAFF", emailVerified: true, status: "ACTIVE" },
    });
    await tx.account.create({
      data: {
        id: newToken().slice(0, 32),
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: passwordHash,
      },
    });
    await tx.staffProfile.create({
      data: {
        userId: user.id,
        invitedById: inv.invitedById,
        roles: { create: existingRoles.map((r) => ({ roleId: r.id })) },
      },
    });
    await audit(
      {
        actorId: user.id,
        action: "staff.accept_invitation",
        entityType: "User",
        entityId: user.id,
        after: { roleIds },
      },
      tx,
    );
    return { userId: user.id, email: user.email };
  });
}

async function activeSuperAdminCount(excludingUserId?: string) {
  return db.user.count({
    where: {
      kind: "STAFF",
      status: "ACTIVE",
      deletedAt: null,
      id: excludingUserId ? { not: excludingUserId } : undefined,
      staff: { roles: { some: { role: { key: SUPER_ADMIN_ROLE_KEY } } } },
    },
  });
}

async function loadTarget(userId: string) {
  const target = await db.user.findFirst({
    where: { id: userId, kind: "STAFF" },
    include: { staff: { include: { roles: { include: { role: true } } } } },
  });
  if (!target?.staff) throw new StaffError("NOT_FOUND", "Staff member not found.");
  const isSuperAdmin = target.staff.roles.some((r) => r.role.key === SUPER_ADMIN_ROLE_KEY);
  return { target, isSuperAdmin };
}

/** Suspension blocks sign-in and revokes every session immediately (SECURITY.md §2). */
export async function suspendStaff(actor: StaffActor | null, userId: string) {
  authorize(actor, "staff:suspend");
  if (userId === actor.userId) throw new StaffError("SELF_ACTION", "You cannot suspend your own account.");
  const { target, isSuperAdmin } = await loadTarget(userId);
  if (isSuperAdmin && !actor.isSuperAdmin) {
    throw new AuthorizationError("FORBIDDEN", "Only a Super Administrator can suspend another one.");
  }
  if (isSuperAdmin && (await activeSuperAdminCount(userId)) === 0) {
    throw new StaffError("LAST_SUPER_ADMIN", "The last active Super Administrator cannot be suspended.");
  }
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
    await tx.staffProfile.update({ where: { userId }, data: { suspendedAt: new Date() } });
    await tx.session.deleteMany({ where: { userId } });
    await audit(
      {
        actorId: actor.userId,
        action: "staff.suspend",
        entityType: "User",
        entityId: userId,
        before: { status: target.status },
        after: { status: "SUSPENDED" },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function reactivateStaff(actor: StaffActor | null, userId: string) {
  authorize(actor, "staff:suspend");
  const { isSuperAdmin } = await loadTarget(userId);
  if (isSuperAdmin && !actor.isSuperAdmin) {
    throw new AuthorizationError("FORBIDDEN", "Only a Super Administrator can reactivate another one.");
  }
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status: "ACTIVE" } });
    await tx.staffProfile.update({ where: { userId }, data: { suspendedAt: null } });
    await audit(
      {
        actorId: actor.userId,
        action: "staff.reactivate",
        entityType: "User",
        entityId: userId,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Replaces a staff member's roles. Role changes take effect on their next request (permissions load per request). */
export async function setStaffRoles(actor: StaffActor | null, userId: string, roleIds: string[]) {
  authorize(actor, "staff:edit");
  if (roleIds.length === 0) throw new StaffError("INVALID_ROLES", "Choose at least one role.");
  const { target, isSuperAdmin } = await loadTarget(userId);
  const roles = await rolesWithGrants(roleIds);
  assertCanAssign(actor, roles);
  if (isSuperAdmin && !actor.isSuperAdmin) {
    throw new AuthorizationError("FORBIDDEN", "Only a Super Administrator can change another one's roles.");
  }
  const staysSuperAdmin = roles.some((r) => r.key === SUPER_ADMIN_ROLE_KEY);
  if (isSuperAdmin && !staysSuperAdmin && (await activeSuperAdminCount(userId)) === 0) {
    throw new StaffError("LAST_SUPER_ADMIN", "The last Super Administrator must keep that role.");
  }
  const before = target.staff!.roles.map((r) => r.role.key);
  await db.$transaction(async (tx) => {
    await tx.staffRole.deleteMany({ where: { staffId: userId } });
    await tx.staffRole.createMany({ data: roleIds.map((roleId) => ({ staffId: userId, roleId })) });
    await audit(
      {
        actorId: actor.userId,
        action: "staff.set_roles",
        entityType: "User",
        entityId: userId,
        before: { roles: before },
        after: { roles: roles.map((r) => r.key) },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Edits a role's permission set. The Super Administrator role is fixed; no one can grant what they lack. */
export async function updateRolePermissions(actor: StaffActor | null, roleId: string, permissions: string[]) {
  authorize(actor, "role:manage");
  const role = await db.role.findUnique({ where: { id: roleId }, include: { permissions: true } });
  if (!role) throw new StaffError("NOT_FOUND", "Role not found.");
  if (role.key === SUPER_ADMIN_ROLE_KEY) {
    throw new AuthorizationError("FORBIDDEN", "The Super Administrator role cannot be edited.");
  }
  const unique = [...new Set(permissions)];
  if (!unique.every(isPermission)) throw new StaffError("INVALID_ROLES", "Unknown permission.");
  if (!canGrantAll(actor, unique)) {
    throw new AuthorizationError("FORBIDDEN", "You can only grant permissions you hold yourself.");
  }
  await db.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({ data: unique.map((permission) => ({ roleId, permission })) });
    await audit(
      {
        actorId: actor.userId,
        action: "role.update_permissions",
        entityType: "Role",
        entityId: roleId,
        before: { permissions: role.permissions.map((p) => p.permission) },
        after: { permissions: unique },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function revokeInvitation(actor: StaffActor | null, invitationId: string) {
  authorize(actor, "staff:create");
  const result = await db.staffInvitation.updateMany({
    where: { id: invitationId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (result.count === 0) throw new StaffError("NOT_FOUND", "Invitation not found or already closed.");
  await audit({
    actorId: actor.userId,
    action: "staff.revoke_invitation",
    entityType: "StaffInvitation",
    entityId: invitationId,
    ipAddress: actor.ipAddress,
  });
}

export async function listStaff(actor: StaffActor | null) {
  authorize(actor, "staff:view");
  const users = await db.user.findMany({
    where: { kind: "STAFF", deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      twoFactorEnabled: true,
      createdAt: true,
      staff: { select: { roles: { select: { role: { select: { id: true, name: true, key: true } } } } } },
      loginEvents: { where: { success: true }, orderBy: { at: "desc" }, take: 1, select: { at: true } },
    },
  });
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    twoFactorEnabled: u.twoFactorEnabled,
    createdAt: u.createdAt,
    lastSignInAt: u.loginEvents[0]?.at ?? null,
    roles: u.staff?.roles.map((r) => r.role) ?? [],
  }));
}

export async function listOpenInvitations(actor: StaffActor | null) {
  authorize(actor, "staff:create");
  return db.staffInvitation.findMany({
    where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, expiresAt: true, createdAt: true },
  });
}

/** Roles the actor may hand out (used to build the invite and role forms). */
export async function listAssignableRoles(actor: StaffActor | null) {
  authorize(actor, "staff:create");
  const roles = await db.role.findMany({ include: { permissions: true }, orderBy: { name: "asc" } });
  return roles
    .filter((r) => (r.key === SUPER_ADMIN_ROLE_KEY ? actor.isSuperAdmin : true))
    .filter((r) =>
      canGrantAll(
        actor,
        r.permissions.map((p) => p.permission),
      ),
    )
    .map((r) => ({ id: r.id, key: r.key, name: r.name, description: r.description ?? "" }));
}

/** Every role with its permissions and how many staff hold it (Roles & Permissions page). */
export async function listRolesForStaff(actor: StaffActor | null) {
  authorize(actor, "role:manage");
  const roles = await db.role.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: { permissions: true, _count: { select: { staff: true } } },
  });
  return roles.map((r) => {
    const permissions = r.permissions.map((p) => p.permission);
    return {
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description ?? "",
      isSystem: r.isSystem,
      staff: r._count.staff,
      permissions,
      fixed: r.key === SUPER_ADMIN_ROLE_KEY,
      // The actor can change this role only if they hold everything it grants.
      editable: r.key !== SUPER_ADMIN_ROLE_KEY && canGrantAll(actor, permissions),
    };
  });
}

const roleSchema = z.object({
  name: z.string().trim().min(3, "Give the role a name of at least 3 characters").max(120),
  description: z.string().trim().max(500).default(""),
  permissions: z.array(z.string()).max(200).default([]),
});

/** Creates a custom role. The same rule applies: only permissions the actor holds. */
export async function createRole(actor: StaffActor | null, raw: unknown) {
  authorize(actor, "role:manage");
  const input = roleSchema.parse(raw);
  const permissions = [...new Set(input.permissions)];
  if (!permissions.every(isPermission)) throw new StaffError("INVALID_ROLES", "Unknown permission.");
  if (!canGrantAll(actor, permissions))
    throw new AuthorizationError("FORBIDDEN", "You can only grant permissions you hold yourself.");
  const base =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "role";
  let key = `custom_${base}`;
  for (let i = 2; await db.role.findUnique({ where: { key } }); i++) key = `custom_${base}_${i}`;
  const role = await db.$transaction(async (tx) => {
    const r = await tx.role.create({
      data: {
        key,
        name: input.name,
        description: input.description || null,
        isSystem: false,
        permissions: { create: permissions.map((permission) => ({ permission })) },
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "role.create",
        entityType: "Role",
        entityId: r.id,
        after: { key, permissions },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return r;
  });
  return { id: role.id };
}

/** Renames a role (system roles keep their key). */
export async function renameRole(actor: StaffActor | null, roleId: string, raw: unknown) {
  authorize(actor, "role:manage");
  const input = roleSchema.pick({ name: true, description: true }).parse(raw);
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role) throw new StaffError("NOT_FOUND", "Role not found.");
  if (role.key === SUPER_ADMIN_ROLE_KEY)
    throw new AuthorizationError("FORBIDDEN", "The Super Administrator role cannot be edited.");
  await db.$transaction(async (tx) => {
    await tx.role.update({
      where: { id: roleId },
      data: { name: input.name, description: input.description || null },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "role.rename",
        entityType: "Role",
        entityId: roleId,
        before: { name: role.name },
        after: { name: input.name },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Deletes a custom role that nobody holds. System roles stay. */
export async function deleteRole(actor: StaffActor | null, roleId: string) {
  authorize(actor, "role:manage");
  const role = await db.role.findUnique({
    where: { id: roleId },
    include: { _count: { select: { staff: true } }, permissions: true },
  });
  if (!role) throw new StaffError("NOT_FOUND", "Role not found.");
  if (role.isSystem)
    throw new StaffError(
      "INVALID_ROLES",
      "Built-in roles cannot be deleted. Remove their permissions instead.",
    );
  if (role._count.staff > 0)
    throw new StaffError(
      "INVALID_ROLES",
      `${role._count.staff} staff member(s) hold this role. Change their roles first.`,
    );
  if (
    !canGrantAll(
      actor,
      role.permissions.map((p) => p.permission),
    )
  )
    throw new AuthorizationError("FORBIDDEN", "You can only delete roles whose permissions you hold.");
  await db.$transaction(async (tx) => {
    await tx.role.delete({ where: { id: roleId } });
    await audit(
      {
        actorId: actor.userId,
        action: "role.delete",
        entityType: "Role",
        entityId: roleId,
        before: { key: role.key },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

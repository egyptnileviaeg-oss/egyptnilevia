import "server-only";
import { db, type Tx } from "@/server/db";
import { hasPermission, SUPER_ADMIN_ROLE_KEY, type Permission } from "./permissions";

/** A signed-in staff member as seen by services. Built from the database on every request, never from the client. */
export type StaffActor = {
  userId: string;
  name: string;
  email: string;
  permissions: ReadonlySet<string>;
  roleKeys: readonly string[];
  isSuperAdmin: boolean;
  twoFactorEnabled: boolean;
  ipAddress?: string | null;
};

export class AuthorizationError extends Error {
  constructor(
    public readonly code: "FORBIDDEN" | "TWO_FACTOR_REQUIRED" | "NOT_STAFF",
    message = "You do not have permission to do this.",
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** Effective permissions of a staff member: the union of their roles' grants. */
export async function loadStaffActor(userId: string, tx: Tx = db): Promise<StaffActor | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      kind: true,
      status: true,
      deletedAt: true,
      twoFactorEnabled: true,
      staff: { select: { roles: { select: { role: { select: { key: true, permissions: true } } } } } },
    },
  });
  if (!user || user.kind !== "STAFF" || user.status !== "ACTIVE" || user.deletedAt || !user.staff)
    return null;
  const roles = user.staff.roles.map((r) => r.role);
  const permissions = new Set(roles.flatMap((r) => r.permissions.map((p) => p.permission)));
  const roleKeys = roles.map((r) => r.key);
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    permissions,
    roleKeys,
    isSuperAdmin: roleKeys.includes(SUPER_ADMIN_ROLE_KEY),
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

/** Throws unless the actor has 2FA enabled and holds the permission. Call at the top of every service function. */
export function authorize(actor: StaffActor | null, permission: Permission): asserts actor is StaffActor {
  if (!actor) throw new AuthorizationError("NOT_STAFF");
  if (!actor.twoFactorEnabled) {
    throw new AuthorizationError("TWO_FACTOR_REQUIRED", "Set up two-factor authentication first.");
  }
  if (!hasPermission(actor.permissions, permission)) throw new AuthorizationError("FORBIDDEN");
}

/** No privilege escalation: an actor may only grant permissions they hold themselves (SECURITY.md §3). */
export function canGrantAll(actor: StaffActor, grants: Iterable<string>): boolean {
  if (actor.permissions.has("*")) return true;
  for (const g of grants) if (g === "*" || !actor.permissions.has(g)) return false;
  return true;
}

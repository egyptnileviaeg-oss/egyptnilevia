import "server-only";
import { db } from "@/server/db";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/** Recent sign-in attempts across all accounts (staff and customers), newest first. */
export async function listLoginEvents(actor: StaffActor | null, take = 100) {
  authorize(actor, "audit:view");
  return db.loginEvent.findMany({
    orderBy: { at: "desc" },
    take,
    select: {
      id: true,
      at: true,
      email: true,
      success: true,
      reason: true,
      ipAddress: true,
      userAgent: true,
      user: { select: { kind: true, name: true } },
    },
  });
}

/** Audit trail of staff actions, newest first. */
export async function listAuditEntries(actor: StaffActor | null, take = 100) {
  authorize(actor, "audit:view");
  return db.auditLog.findMany({
    orderBy: { at: "desc" },
    take,
    select: {
      id: true,
      at: true,
      action: true,
      entityType: true,
      entityId: true,
      before: true,
      after: true,
      ipAddress: true,
      actor: { select: { name: true, email: true } },
    },
  });
}

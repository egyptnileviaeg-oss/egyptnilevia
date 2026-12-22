import "server-only";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/** How long page views are kept (D-075). The daily departures cron deletes older rows. */
const KEY = "analytics.retentionMonths";
export const RETENTION_CHOICES = [6, 13, 25] as const;
const DEFAULT_MONTHS = 25;

export async function retentionMonths(): Promise<number> {
  const v = (await db.companySetting.findUnique({ where: { key: KEY } }))?.value;
  return (RETENTION_CHOICES as readonly unknown[]).includes(v) ? (v as number) : DEFAULT_MONTHS;
}

export async function saveRetention(actor: StaffActor, months: number) {
  authorize(actor, "settings:manage");
  if (!(RETENTION_CHOICES as readonly number[]).includes(months)) throw new EditError("Choose one of the listed periods.");
  const before = await retentionMonths();
  await db.$transaction(async (tx) => {
    await tx.companySetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: months, updatedById: actor.userId },
      update: { value: months, updatedById: actor.userId },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "analytics.retention",
        entityType: "company_setting",
        entityId: KEY,
        before: { months: before },
        after: { months },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Deletes in batches so that visitors' writes are never blocked for long. */
export async function purgeOldPageViews(now = new Date()): Promise<number> {
  const cutoff = addDays(cairoDate(now), -Math.round((await retentionMonths()) * 30.44));
  let total = 0;
  for (let i = 0; i < 100; i++) {
    const n = await db.$executeRaw`DELETE FROM page_view WHERE day < ${cutoff} ORDER BY day LIMIT 5000`;
    total += n;
    if (n < 5000) break;
  }
  return total;
}

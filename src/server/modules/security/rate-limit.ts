import "server-only";
import { db } from "@/server/db";

export type RateLimitRule = { limit: number; windowSeconds: number };

/** Named limits for app-level endpoints (auth forms call these before Better Auth; SECURITY.md §4). */
export const RATE_LIMITS = {
  signIn: { limit: 8, windowSeconds: 300 },
  signUp: { limit: 5, windowSeconds: 3600 },
  passwordReset: { limit: 5, windowSeconds: 3600 },
  twoFactor: { limit: 8, windowSeconds: 300 },
  invitationAccept: { limit: 10, windowSeconds: 3600 },
  staffInvite: { limit: 30, windowSeconds: 3600 },
  enquiry: { limit: 5, windowSeconds: 3600 },
  newsletter: { limit: 5, windowSeconds: 3600 },
  trackBooking: { limit: 10, windowSeconds: 600 },
  booking: { limit: 10, windowSeconds: 3600 },
  support: { limit: 20, windowSeconds: 3600 },
  review: { limit: 10, windowSeconds: 3600 },
  dataExport: { limit: 5, windowSeconds: 3600 },
  passwordChange: { limit: 5, windowSeconds: 900 },
  mediaUpload: { limit: 120, windowSeconds: 600 },
  payment: { limit: 12, windowSeconds: 3600 },
  mcp: { limit: 60, windowSeconds: 60 },
} as const satisfies Record<string, RateLimitRule>;

/**
 * Fixed-window counter in `rate_limit_bucket`. Returns false when the caller is over the limit.
 * One upsert statement increments the row under its lock and hands the new count back through
 * LAST_INSERT_ID() on the same connection, so concurrent requests are counted exactly (MySQL and MariaDB).
 */
export async function consumeRateLimit(key: string, rule: RateLimitRule, retries = 2): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + rule.windowSeconds * 1000);
  try {
    const count = await db.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO rate_limit_bucket (\`key\`, \`count\`, resetAt) VALUES (${key}, LAST_INSERT_ID(1), ${resetAt})
        ON DUPLICATE KEY UPDATE
          \`count\` = LAST_INSERT_ID(IF(resetAt <= ${now}, 1, \`count\` + 1)),
          resetAt = IF(resetAt <= ${now}, ${resetAt}, resetAt)`;
      const rows = await tx.$queryRaw<Array<{ n: bigint | number }>>`SELECT LAST_INSERT_ID() AS n`;
      return Number(rows[0]?.n ?? Number.MAX_SAFE_INTEGER);
    });
    return count <= rule.limit;
  } catch (error) {
    // InnoDB may pick this statement as a deadlock victim under heavy concurrency; retry is safe.
    if (retries > 0 && String(error).includes("1213")) return consumeRateLimit(key, rule, retries - 1);
    throw error;
  }
}

/** Deletes finished counters, so the table stays small (daily cron). */
export async function clearExpiredRateLimits(): Promise<number> {
  const { count } = await db.rateLimitBucket.deleteMany({ where: { resetAt: { lt: new Date() } } });
  return count;
}

/** Applies every key (e.g. per IP and per email); all must pass. */
export async function consumeAll(keys: Array<string | null>, rule: RateLimitRule): Promise<boolean> {
  let ok = true;
  for (const key of keys) if (key && !(await consumeRateLimit(key, rule))) ok = false;
  return ok;
}

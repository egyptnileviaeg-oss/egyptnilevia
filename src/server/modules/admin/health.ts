import "server-only";
import { paypalConfig } from "@/server/modules/payments/paypal";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { putFile, readStoredFile, removeFile } from "@/server/modules/media/storage";
import { forwardedChain } from "@/server/modules/security/request";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

export type HealthCheck = { name: string; state: "ok" | "warning" | "problem"; detail: string };

/**
 * Live checks for Settings → System health. Never shows secret values, only whether they are set.
 * Each check runs for real (database query, file write and read, email queue counts).
 */
export async function systemHealth(actor: StaffActor, headers?: Headers): Promise<HealthCheck[]> {
  authorize(actor, "settings:manage");
  const e = env();
  const checks: HealthCheck[] = [];
  const prod = e.NODE_ENV === "production";

  const t0 = performance.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const ms = Math.round(performance.now() - t0);
    checks.push({ name: "Database", state: ms > 500 ? "warning" : "ok", detail: `Answered in ${ms} ms.` });
  } catch {
    checks.push({ name: "Database", state: "problem", detail: "The database did not answer." });
  }

  const key = `health-check/${Date.now()}.txt`;
  try {
    await putFile(key, Buffer.from("ok"));
    const back = await readStoredFile(key);
    await removeFile(key);
    checks.push(
      back?.toString() === "ok"
        ? { name: "File storage", state: "ok", detail: "Uploads can be written and read." }
        : { name: "File storage", state: "problem", detail: "A test file could not be read back." },
    );
  } catch {
    checks.push({ name: "File storage", state: "problem", detail: "A test file could not be written." });
  }

  const dayAgo = new Date(Date.now() - 86_400_000);
  const [queued, stuck, failed] = await Promise.all([
    db.emailLog.count({ where: { status: "QUEUED" } }),
    db.emailLog.count({ where: { status: "QUEUED", createdAt: { lt: new Date(Date.now() - 30 * 60_000) } } }),
    db.emailLog.count({ where: { status: "FAILED", createdAt: { gte: dayAgo } } }),
  ]);
  const smtpLocal = e.EMAIL_TRANSPORT === "smtp" && ["localhost", "127.0.0.1"].includes(e.SMTP_HOST);
  checks.push({
    name: "Email sending",
    state:
      (prod && smtpLocal) || e.EMAIL_TRANSPORT === "memory" || stuck > 0
        ? "warning"
        : failed > 0
          ? "warning"
          : "ok",
    detail: [
      e.EMAIL_TRANSPORT === "memory"
        ? "Emails are kept in memory and not sent (test mode)."
        : smtpLocal
          ? "The mail server is this machine (development)."
          : `Mail server ${e.SMTP_HOST}:${e.SMTP_PORT}${e.SMTP_USER ? ", with sign-in" : ""}.`,
      `${queued} waiting, ${stuck} waiting over 30 minutes, ${failed} failed in the last 24 hours.`,
    ].join(" "),
  });

  checks.push(
    e.CRON_SECRET
      ? {
          name: "Scheduled jobs",
          state: "ok",
          detail: "The cron key is set, so the email, booking and departure jobs can run.",
        }
      : {
          name: "Scheduled jobs",
          state: prod ? "problem" : "warning",
          detail:
            "CRON_SECRET is not set: reminders, emails and departure updates will not run on a schedule.",
        },
  );

  const paypal = await paypalConfig().catch(() => null);
  checks.push({
    name: "Online payment (PayPal)",
    state: !paypal ? "warning" : prod && paypal.mode === "sandbox" ? "warning" : "ok",
    detail: !paypal
      ? "Not set up: travellers can pay by transfer only. Add the keys in Settings → Integrations."
      : `Set up in ${paypal.mode === "live" ? "live" : "test (sandbox)"} mode${paypal.webhookId ? " with payment notifications" : ", without payment notifications (add the webhook ID)"}.`,
  });

  checks.push({
    name: "Website address",
    state: prod && !e.APP_URL.startsWith("https://") ? "problem" : "ok",
    detail: e.APP_URL,
  });

  // A normal visit carries no address header of its own, so every address seen here was added by our proxies.
  if (headers) {
    const seen = forwardedChain(headers).length;
    const set = e.TRUSTED_PROXY_HOPS;
    checks.push({
      name: "Visitor address",
      state: seen === 0 || (set && set === seen) ? "ok" : "warning",
      detail:
        seen === 0
          ? "No proxy in front of the website."
          : set === seen
            ? `Read behind ${seen} proxies.`
            : `This visit passed ${seen} proxies. Set TRUSTED_PROXY_HOPS=${seen} in the hosting environment, so nobody can get around the attempt limits with a made-up address.`,
    });
  }
  return checks;
}

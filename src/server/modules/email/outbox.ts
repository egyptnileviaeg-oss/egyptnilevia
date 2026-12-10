import "server-only";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { deliver } from "./mailer";

const MAX_ATTEMPTS = 5;

/**
 * Replies go to the right team inbox: booking and payment emails to the booking address, enquiry emails
 * to the enquiry address (Dashboard → Settings → Notifications), newsletter emails to NEWSLETTER_REPLY_TO.
 */
async function replyAddress(templateKey: string): Promise<string | null> {
  const group = templateKey.split(".")[0];
  if (group === "newsletter") return env().NEWSLETTER_REPLY_TO?.includes("@") ? env().NEWSLETTER_REPLY_TO! : null;
  const key =
    group === "booking" || group === "payment" ? "notifications.bookingEmail" : group === "enquiry" ? "notifications.enquiryEmail" : null;
  if (!key) return null;
  const row = await db.companySetting.findUnique({ where: { key } });
  return typeof row?.value === "string" && row.value.includes("@") ? row.value : null;
}

async function attempt(id: string): Promise<boolean> {
  const row = await db.emailLog.findUnique({ where: { id } });
  if (!row || row.status === "SENT") return true;
  try {
    const replyTo = await replyAddress(row.templateKey);
    const messageId = await deliver({ to: row.to, subject: row.subject, html: row.html, text: row.text, ...(replyTo ? { replyTo } : {}) });
    await db.emailLog.update({
      where: { id },
      data: {
        status: "SENT",
        sentAt: new Date(),
        providerMessageId: messageId,
        attempts: { increment: 1 },
        error: null,
      },
    });
    return true;
  } catch (error) {
    await db.emailLog.update({
      where: { id },
      data: { status: "FAILED", attempts: { increment: 1 }, error: String(error).slice(0, 2000) },
    });
    return false;
  }
}

/**
 * Records the email in the outbox (`email_log`) and tries to send it straight away.
 * A failed send stays FAILED and is retried by the cron endpoint (D-029). Never throws for transport errors.
 */
export async function queueEmail(input: {
  to: string;
  templateKey: string;
  locale: string;
  subject: string;
  html: string;
  text: string;
  bookingId?: string;
}): Promise<{ id: string; sent: boolean }> {
  const row = await db.emailLog.create({ data: { ...input, status: "QUEUED" } });
  return { id: row.id, sent: await attempt(row.id) };
}

/** Retries queued/failed emails with backoff by attempt count. Called by `/api/cron/email`. */
export async function retryPendingEmails(limit = 25): Promise<{ retried: number; sent: number }> {
  const stale = new Date(Date.now() - 2 * 60 * 1000);
  const rows = await db.emailLog.findMany({
    where: { status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: MAX_ATTEMPTS }, createdAt: { lt: stale } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let sent = 0;
  for (const { id } of rows) if (await attempt(id)) sent++;
  return { retried: rows.length, sent };
}

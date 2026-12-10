import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/server/env";

export type OutgoingEmail = { to: string; subject: string; html: string; text: string; replyTo?: string };

/** Messages captured when EMAIL_TRANSPORT=memory (integration tests). */
export const memoryOutbox: OutgoingEmail[] = [];

let transporter: Transporter | undefined;

function smtp(): Transporter {
  const e = env();
  transporter ??= nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined,
  });
  return transporter;
}

/** Sends one message. Returns the provider message id. Throws on transport failure. */
export async function deliver(message: OutgoingEmail): Promise<string> {
  if (env().EMAIL_TRANSPORT === "memory") {
    memoryOutbox.push(message);
    return `memory-${memoryOutbox.length}`;
  }
  const info = await smtp().sendMail({ from: env().EMAIL_FROM, ...message });
  return String(info.messageId ?? "");
}

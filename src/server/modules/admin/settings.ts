import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { BOOKING_SETTING_DEFAULTS, getBookingSettings } from "@/server/modules/booking/settings";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * General settings (Phase 6): the company details shown in the footer and contact page, where staff
 * notices go, and booking hold times. Online payment settings arrive with payments in Phase 9.
 */
const COMPANY_KEYS = ["legalName", "email", "phone", "whatsapp", "address", "licence", "extraPhones", "extraEmails"] as const;
export const SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "x",
  "linkedin",
  "tripadvisor",
] as const;

export async function readGeneralSettings(actor: StaffActor) {
  authorize(actor, "settings:manage");
  const [rows, social, booking] = await Promise.all([
    db.companySetting.findMany({
      where: { OR: [{ key: { startsWith: "company." } }, { key: { startsWith: "notifications." } }] },
    }),
    db.socialLink.findMany({ orderBy: { sortOrder: "asc" } }),
    getBookingSettings(),
  ]);
  const str = (key: string) => {
    const v = rows.find((r) => r.key === key)?.value;
    if (typeof v === "string") return v;
    if (v && typeof v === "object" && typeof (v as Record<string, unknown>).en === "string")
      return (v as Record<string, string>).en;
    return "";
  };
  return {
    company: Object.fromEntries(COMPANY_KEYS.map((k) => [k, str(`company.${k}`)])) as Record<
      (typeof COMPANY_KEYS)[number],
      string
    >,
    enquiryEmail: str("notifications.enquiryEmail"),
    bookingEmail: str("notifications.bookingEmail"),
    paymentHoldHours: booking.paymentHoldHours,
    requestHoldHours: booking.requestHoldHours,
    horizonDays: booking.horizonDays,
    requirePrepayment: booking.requirePrepayment,
    social: SOCIAL_PLATFORMS.map((platform) => {
      const s = social.find((x) => x.platform === platform);
      return { platform, url: s?.url ?? "", enabled: s?.enabled ?? false };
    }),
  };
}

const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email address").max(254)]);
const httpsUrl = z.union([
  z.literal(""),
  z.url({ protocol: /^https$/, message: "Links must start with https://" }).max(500),
]);

const settingsSchema = z.object({
  company: z.object({
    legalName: z.string().trim().max(200).default(""),
    email: optionalEmail.default(""),
    phone: z.string().trim().max(40).default(""),
    whatsapp: z
      .string()
      .trim()
      .max(40)
      .regex(
        /^$|^\+?[0-9 ]{6,20}$/,
        "WhatsApp number: digits with the country code, such as +20 100 123 4567",
      )
      .default(""),
    address: z.string().trim().max(500).default(""),
    // Extra numbers and addresses for the contact page, one per line.
    extraPhones: z.string().trim().max(500).default(""),
    extraEmails: z
      .string()
      .trim()
      .max(1000)
      .default("")
      .refine((v) => v.split(/\r?\n/).every((l) => !l.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.trim())), "Enter one valid email address per line"),
    licence: z.string().trim().max(120).default(""),
  }),
  enquiryEmail: optionalEmail.default(""),
  bookingEmail: optionalEmail.default(""),
  paymentHoldHours: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30),
  requestHoldHours: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30),
  horizonDays: z.coerce.number().int().min(30, "Open bookings at least 30 days ahead").max(730),
  social: z
    .array(z.object({ platform: z.enum(SOCIAL_PLATFORMS), url: httpsUrl, enabled: z.boolean() }))
    .max(SOCIAL_PLATFORMS.length),
});

export async function saveGeneralSettings(actor: StaffActor, raw: unknown) {
  authorize(actor, "settings:manage");
  const input = settingsSchema.parse(raw);
  if (input.social.some((s) => s.enabled && !s.url))
    throw new SettingsError("Add the link before showing a social network.");
  const values: [string, Prisma.InputJsonValue | null][] = [
    ...COMPANY_KEYS.map((k) => [`company.${k}`, input.company[k] || null] as [string, string | null]),
    ["notifications.enquiryEmail", input.enquiryEmail.toLowerCase() || null],
    ["notifications.bookingEmail", input.bookingEmail.toLowerCase() || null],
    ["booking.paymentHoldHours", input.paymentHoldHours],
    ["booking.requestHoldHours", input.requestHoldHours],
    ["booking.horizonDays", input.horizonDays],
  ];
  await db.$transaction(async (tx) => {
    for (const [key, value] of values) {
      if (value === null) await tx.companySetting.deleteMany({ where: { key } });
      else
        await tx.companySetting.upsert({
          where: { key },
          create: { key, value, updatedById: actor.userId },
          update: { value, updatedById: actor.userId },
        });
    }
    for (const [i, s] of input.social.entries()) {
      const existing = await tx.socialLink.findFirst({ where: { platform: s.platform } });
      if (!s.url) {
        if (existing) await tx.socialLink.delete({ where: { id: existing.id } });
        continue;
      }
      const data = { url: s.url, enabled: s.enabled, sortOrder: i };
      if (existing) await tx.socialLink.update({ where: { id: existing.id }, data });
      else await tx.socialLink.create({ data: { platform: s.platform, ...data } });
    }
    await audit(
      {
        actorId: actor.userId,
        action: "settings.general",
        entityType: "CompanySetting",
        entityId: "general",
        after: { keys: values.map(([k]) => k) },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export class SettingsError extends Error {}
export { BOOKING_SETTING_DEFAULTS };

import "server-only";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { COUNTRY_CODES } from "@/lib/countries";
import { db } from "@/server/db";

/** The customer's own details. Email changes are not offered here (the address is the sign-in). */
export async function readMyProfile(userId: string) {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      emailVerified: true,
      preferredLocale: true,
      twoFactorEnabled: true,
      createdAt: true,
      customer: { select: { phone: true, country: true, marketingConsentAt: true } },
    },
  });
  if (!u) return null;
  return {
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    preferredLocale: u.preferredLocale,
    twoFactorEnabled: u.twoFactorEnabled,
    createdAt: u.createdAt,
    phone: u.customer?.phone ?? "",
    country: u.customer?.country ?? "",
  };
}

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === "" || /^[+0-9 ()./-]{6,40}$/.test(v)),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || COUNTRY_CODES.includes(v)),
  preferredLocale: z.string().refine(isLocale),
});

export type ProfileField = "name" | "phone" | "country" | "preferredLocale";

export async function updateMyProfile(
  userId: string,
  raw: unknown,
): Promise<{ ok: true; locale: string } | { ok: false; field: ProfileField }> {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, field: (parsed.error.issues[0]?.path[0] as ProfileField) ?? "name" };
  const { name, phone, country, preferredLocale } = parsed.data;
  await db.user.update({
    where: { id: userId },
    data: {
      name,
      preferredLocale,
      customer: {
        upsert: {
          create: { phone: phone || null, country: country || null },
          update: { phone: phone || null, country: country || null },
        },
      },
    },
  });
  return { ok: true, locale: preferredLocale };
}

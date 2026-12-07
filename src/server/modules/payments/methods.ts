import "server-only";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { getBookingSettings } from "@/server/modules/booking/settings";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { readBankAccounts } from "./bank-accounts";
import { paypalConfig, paypalConfigured } from "./paypal";
import { PAYMENT_METHODS, PaymentError } from "./staff";

/**
 * Payment configuration (Settings → Payments): which methods travellers see, their wording per
 * language (bank details, wallet numbers) and whether bookings must be paid before they are confirmed
 * (D-041). Secrets never go here; PayPal keys stay in environment variables.
 */
export async function getPaymentSettings(actor: StaffActor) {
  authorize(actor, "settings:manage");
  const [methods, booking, pp] = await Promise.all([
    db.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    getBookingSettings(),
    paypalConfig(),
  ]);
  return {
    requirePrepayment: booking.requirePrepayment,
    paypal: { configured: !!pp, env: pp?.mode ?? "sandbox", webhook: !!pp?.webhookId },
    methods: methods.map((m) => ({
      code: m.code,
      enabled: m.enabled,
      sortOrder: m.sortOrder,
      allowsDeposit: m.allowsDeposit,
      translations: Object.fromEntries(
        locales.map((l) => {
          const t = ((m.translations ?? {}) as Record<string, { label?: string; instructions?: string }>)[l];
          return [l, { label: t?.label ?? "", instructions: t?.instructions ?? "" }];
        }),
      ),
    })),
  };
}

const text = z.object({ label: z.string().trim().max(80), instructions: z.string().trim().max(2000) });
const methodSchema = z.object({
  enabled: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(99),
  allowsDeposit: z.boolean(),
  translations: z.partialRecord(z.enum(locales), text),
});

export async function savePaymentMethod(actor: StaffActor, code: string, raw: unknown) {
  authorize(actor, "settings:manage");
  const method = z.enum(PAYMENT_METHODS).parse(code);
  const input = methodSchema.parse(raw);
  const en = input.translations.en;
  if (input.enabled) {
    if (!en?.label) throw new PaymentError("Add the English name before switching the method on.");
    if (
      method !== "PAYPAL" &&
      method !== "CASH_ON_SITE" &&
      !en.instructions &&
      !(method === "BANK_TRANSFER" && (await readBankAccounts()).length > 0)
    )
      throw new PaymentError(
        "Add the English payment details (account, wallet number) before switching the method on.",
      );
    if (method === "PAYPAL" && !(await paypalConfigured()))
      throw new PaymentError(
        "PayPal keys are not set on the server yet (PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET).",
      );
  }
  // A language counts as published only when it has a name (and details for transfer methods).
  const translations = Object.fromEntries(
    Object.entries(input.translations).flatMap(([l, t]) =>
      t.label || t.instructions
        ? [
            [
              l,
              {
                label: t.label,
                instructions: t.instructions,
                status:
                  t.label && (method === "PAYPAL" || method === "CASH_ON_SITE" || t.instructions)
                    ? "PUBLISHED"
                    : "DRAFT",
              },
            ],
          ]
        : [],
    ),
  );
  const before = await db.paymentMethod.findUnique({ where: { code: method } });
  await db.$transaction(async (tx) => {
    await tx.paymentMethod.update({
      where: { code: method },
      data: {
        enabled: input.enabled,
        sortOrder: input.sortOrder,
        allowsDeposit: input.allowsDeposit,
        translations,
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "settings.payment_method",
        entityType: "payment_method",
        entityId: method,
        before: { enabled: before?.enabled ?? false },
        after: { enabled: input.enabled, allowsDeposit: input.allowsDeposit },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function setRequirePrepayment(actor: StaffActor, value: boolean) {
  authorize(actor, "settings:manage");
  if (value) {
    const any = await db.paymentMethod.count({ where: { enabled: true, code: { not: "CASH_ON_SITE" } } });
    if (!any) throw new PaymentError("Switch on at least one way to pay in advance first.");
  }
  await db.$transaction(async (tx) => {
    await tx.companySetting.upsert({
      where: { key: "booking.requirePrepayment" },
      create: { key: "booking.requirePrepayment", value },
      update: { value },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "settings.require_prepayment",
        entityType: "setting",
        entityId: "booking.requirePrepayment",
        after: { value },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

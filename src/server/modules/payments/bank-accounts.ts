import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Bank accounts shown at checkout for bank transfers (D-068), e.g. a US dollar and an Egyptian pound
 * account. Stored as a company setting; not secret (travellers see them to pay).
 */
export const BANK_ACCOUNTS_KEY = "payments.bankAccounts";

const s = (max: number) => z.string().trim().max(max).default("");
const account = z.object({
  bankName: z.string().trim().min(2, "Enter the bank name.").max(120),
  holder: z.string().trim().min(2, "Enter the account holder.").max(160),
  accountNumber: s(64),
  iban: s(64),
  swift: s(20),
  currency: z.enum(["USD", "EGP", "EUR"]),
});
const schema = z
  .array(account.refine((a) => a.accountNumber || a.iban, { message: "Enter an account number or IBAN." }))
  .max(10);
export type BankAccount = z.infer<typeof account>;

export async function readBankAccounts(): Promise<BankAccount[]> {
  const row = await db.companySetting.findUnique({ where: { key: BANK_ACCOUNTS_KEY } });
  const r = schema.safeParse(row?.value ?? []);
  return r.success ? r.data : [];
}

export async function saveBankAccounts(actor: StaffActor, raw: unknown) {
  authorize(actor, "settings:manage");
  const value = schema.parse(raw);
  await db.$transaction(async (tx) => {
    await tx.companySetting.upsert({
      where: { key: BANK_ACCOUNTS_KEY },
      create: { key: BANK_ACCOUNTS_KEY, value, updatedById: actor.userId },
      update: { value, updatedById: actor.userId },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "settings.bank_accounts",
        entityType: "company_setting",
        entityId: BANK_ACCOUNTS_KEY,
        after: { accounts: value.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

import type { Metadata } from "next";
import Link from "next/link";
import { localeInfo, locales } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { getPaymentSettings, METHOD_LABEL, readBankAccounts } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader } from "../../ui";
import { BankAccountsForm, MethodForm, PrepaymentForm } from "./PaymentSettingsForms";

export const metadata: Metadata = { title: "Payment configuration" };

export default async function PaymentSettingsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "settings:manage")) return <NoAccess />;
  const [s, accounts] = await Promise.all([getPaymentSettings(actor), readBankAccounts()]);
  const langs = locales.map((l) => ({ code: l, name: localeInfo[l].englishName }));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payment configuration"
        description="Choose how travellers can pay and write the payment details in each language. Amounts are in USD."
      />
      <section className="rounded-xl border border-grey-200 bg-white p-5 text-sm shadow-card">
        <h2 className="text-base font-semibold text-admin-900">PayPal connection</h2>
        {s.paypal.configured ? (
          <p className="mt-2">
            Connected to PayPal{" "}
            <strong>{s.paypal.env === "live" ? "live (real money)" : "sandbox (test money only)"}</strong>.{" "}
            {s.paypal.webhook
              ? "Webhook notifications are verified."
              : "Webhook ID missing: add it under Integrations so payments finish even when a traveller closes the browser."}
          </p>
        ) : (
          <p className="mt-2">
            Not connected. Add your PayPal keys under{" "}
            <Link href="/dashboard/settings/integrations" className="underline">
              Settings → Integrations
            </Link>
            ; PayPal can be switched on here afterwards.
          </p>
        )}
      </section>
      <PrepaymentForm value={s.requirePrepayment} />
      <BankAccountsForm initial={accounts} />
      {s.methods.map((m) => (
        <MethodForm
          key={m.code}
          method={m}
          name={METHOD_LABEL[m.code]}
          langs={langs}
          paypalReady={s.paypal.configured}
        />
      ))}
    </div>
  );
}

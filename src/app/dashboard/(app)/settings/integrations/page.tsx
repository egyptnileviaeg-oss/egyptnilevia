import { ArrowRight, Banknote, Smartphone, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listIntegrations } from "@/server/modules/integrations/store";
import { getPaymentSettings, METHOD_LABEL } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { card, PageHeader } from "../../ui";
import { IntegrationCard } from "./IntegrationCard";

export const metadata: Metadata = { title: "Integrations" };

const MANUAL = [
  { code: "BANK_TRANSFER", icon: Banknote, tint: "from-admin-mint to-[#cdeee4] text-admin-teal-ink" },
  { code: "INSTAPAY", icon: Smartphone, tint: "from-admin-lavender to-[#e2dbff] text-admin-violet" },
  { code: "VODAFONE_CASH", icon: Wallet, tint: "from-[#ffe4e4] to-[#ffd0d0] text-danger-600" },
] as const;

export default async function IntegrationsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "settings:manage")) return <NoAccess />;
  const [list, pay] = await Promise.all([listIntegrations(actor), getPaymentSettings(actor)]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Integrations"
        description="Connect Google and PayPal with your own keys. Secret keys are stored encrypted and are never shown again after saving."
      />
      <div className="grid gap-5 xl:grid-cols-2">
        {list.map((i) => (
          <IntegrationCard
            key={i.id}
            id={i.id}
            name={i.name}
            about={i.about}
            enabled={i.enabled}
            source={i.source}
            fields={i.fields}
          />
        ))}
      </div>
      <section aria-labelledby="manual" className="flex flex-col gap-3">
        <h2 id="manual" className="text-[1.05rem] font-semibold text-admin-900">
          Transfers and wallets
        </h2>
        <p className="max-w-3xl text-sm text-grey-700">
          Bank transfer, InstaPay and Vodafone Cash have no public payment API for websites. Travellers see
          your account details, send the money and upload the receipt; your team confirms it under Payment
          verification.
        </p>
        <ul className="grid gap-4 md:grid-cols-3">
          {MANUAL.map((m) => {
            const method = pay.methods.find((x) => x.code === m.code);
            const ready = !!method?.translations.en?.instructions;
            return (
              <li key={m.code} className={`${card} flex flex-col gap-3 p-5`}>
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className={`grid size-11 place-items-center rounded-xl bg-gradient-to-br ${m.tint}`}
                  >
                    <m.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-admin-900">{METHOD_LABEL[m.code]}</h3>
                    <p className="text-xs text-grey-500">
                      {method?.enabled ? "Shown to travellers" : "Off"} ·{" "}
                      {ready ? "Details added" : "No details yet"}
                    </p>
                  </div>
                </div>
                <Link
                  href="/dashboard/settings/payments"
                  className="mt-auto inline-flex items-center gap-1 text-[0.84rem] font-medium text-admin-royal hover:underline"
                >
                  Edit account details
                  <ArrowRight aria-hidden className="size-3.5 rtl:rotate-180" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

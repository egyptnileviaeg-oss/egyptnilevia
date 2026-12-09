"use client";

import { PaymentLogos } from "@/components/site/PaymentMarks";
import { useActionState, useEffect, useId, useState } from "react";
import { manualPaymentAction, payPalAction, type PayActionState } from "@/app/[locale]/(site)/pay/actions";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import { Field, FormAlert, inputClass, SubmitButton } from "./shared";

type Method = { code: string; label: string; instructions: string; allowsDeposit: boolean };
export type BankAccountView = { bankName: string; holder: string; accountNumber: string; iban: string; swift: string; currency: string };
const LOGO: Record<string, string> = { PAYPAL: "PayPal", BANK_TRANSFER: "Bank transfer", INSTAPAY: "InstaPay", VODAFONE_CASH: "Vodafone Cash" };
type Props = {
  locale: Locale;
  reference: string;
  k: string;
  due: string;
  deposit: string | null;
  methods: Method[];
  money: { due: string; deposit: string | null };
  maxMb: number;
  t: Messages["pay"];
};

/** Deposit or full amount; shown only when a deposit is possible for the chosen method. */
function AmountChoice({ name, t, money, deposit }: { name: string; t: Messages["pay"]; money: Props["money"]; deposit: boolean }) {
  const id = useId();
  if (!deposit) return <input type="hidden" name="choice" value="balance" />;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-navy-900">{t.amountTitle}</legend>
      <label className="flex items-center gap-3 text-sm">
        <input type="radio" name="choice" value="balance" defaultChecked className="size-4 accent-navy-900" id={`${id}-${name}-b`} />
        {t.payBalance.replace("{amount}", money.due)}
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="radio" name="choice" value="deposit" className="size-4 accent-navy-900" id={`${id}-${name}-d`} />
        {t.payDeposit.replace("{amount}", money.deposit ?? "")}
      </label>
      <p className="text-sm text-grey-500">{t.depositNote}</p>
    </fieldset>
  );
}

export function PayPalForm(props: Props & { method: Method }) {
  const { t } = props;
  const [state, action, pending] = useActionState<PayActionState, FormData>(payPalAction, { status: "idle" });
  const [via, setVia] = useState<"paypal" | "card">("paypal");
  useEffect(() => {
    if (state.status === "redirect") window.location.assign(state.url);
  }, [state]);
  const option = (value: "paypal" | "card", title: string, body: string, logos: string[]) => (
    <label
      className={`flex cursor-pointer items-start gap-3 border p-4 ${via === value ? "border-navy-900 bg-ivory-50" : "border-grey-200"}`}
    >
      <input type="radio" name="via" value={value} checked={via === value} onChange={() => setVia(value)} className="mt-1 size-4 accent-navy-900" />
      <span className="flex-1">
        <span className="block font-medium text-navy-900">{title}</span>
        <span className="block text-sm text-grey-700">{body}</span>
        <PaymentLogos labels={logos} className="mt-2" />
      </span>
    </label>
  );
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="locale" value={props.locale} />
      <input type="hidden" name="reference" value={props.reference} />
      <input type="hidden" name="k" value={props.k} />
      {state.status === "error" && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <fieldset className="space-y-3">
        <legend className="sr-only">{t.paypalTitle}</legend>
        {option("paypal", t.viaPaypal, t.viaPaypalBody, ["PayPal"])}
        {option("card", t.viaCard, t.viaCardBody, ["Visa", "Mastercard", "American Express"])}
      </fieldset>
      <AmountChoice name="paypal" t={t} money={props.money} deposit={!!props.deposit && props.method.allowsDeposit} />
      <SubmitButton
        pending={pending || state.status === "redirect"}
        label={via === "card" ? t.cardButton : t.paypalButton}
        pendingLabel={t.redirecting}
      />
      <p className="text-sm text-grey-500">{t.secure}</p>
    </form>
  );
}

export function ManualPaymentForm(props: Props & { bankAccounts?: BankAccountView[] }) {
  const { t, methods } = props;
  const [state, action, pending] = useActionState<PayActionState, FormData>(manualPaymentAction, { status: "idle" });
  const [code, setCode] = useState(methods[0]?.code ?? "");
  const method = methods.find((m) => m.code === code) ?? methods[0];
  if (state.status === "sent") return <FormAlert tone="success">{t.results.sent}</FormAlert>;
  if (!method) return null;
  return (
    <form action={action} className="space-y-5" encType="multipart/form-data">
      <input type="hidden" name="reference" value={props.reference} />
      <input type="hidden" name="k" value={props.k} />
      {state.status === "error" && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-navy-900">{t.method}</legend>
        {methods.map((m) => (
          <label
            key={m.code}
            className={`flex cursor-pointer items-center gap-3 border p-4 ${code === m.code ? "border-navy-900 bg-ivory-50" : "border-grey-200"}`}
          >
            <input type="radio" name="method" value={m.code} checked={method.code === m.code} onChange={() => setCode(m.code)} className="size-4 accent-navy-900" />
            <span className="flex-1 font-medium text-navy-900">{m.label}</span>
            {LOGO[m.code] && <PaymentLogos labels={[LOGO[m.code]]} />}
          </label>
        ))}
      </fieldset>
      <div className="border border-grey-200 bg-ivory-50 p-4">
        <p className="text-sm font-medium text-navy-900">
          {t.details}: {method.label}
        </p>
        {method.code === "BANK_TRANSFER" && !!props.bankAccounts?.length && (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {props.bankAccounts.map((a, i) => (
              <li key={i} className="border border-grey-200 bg-white p-3 text-sm" dir="ltr">
                <p className="font-semibold text-navy-900">
                  {a.bankName} · {a.currency}
                </p>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-charcoal-900">
                  {(
                    [
                      [t.accountHolder, a.holder],
                      [t.accountNumber, a.accountNumber],
                      ["IBAN", a.iban],
                      ["SWIFT", a.swift],
                    ] as const
                  )
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="text-grey-500">{k}</dt>
                        <dd className="font-mono break-all select-all">{v}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
        {method.instructions && (
          <p className="mt-2 whitespace-pre-line text-sm text-charcoal-900" dir="auto">
            {method.instructions}
          </p>
        )}
        <p className="mt-2 text-sm text-grey-700">{t.useReference.replace("{reference}", props.reference)}</p>
      </div>
      <AmountChoice name="manual" t={t} money={props.money} deposit={!!props.deposit && method.allowsDeposit} />
      <Field id="pay-ref" label={t.transactionRef} hint={t.transactionHint}>
        <input id="pay-ref" name="customerReference" maxLength={120} autoComplete="off" dir="ltr" aria-describedby="pay-ref-hint" className={inputClass} />
      </Field>
      <Field id="pay-proof" label={t.proof} hint={t.proofHint.replace("{mb}", String(props.maxMb))}>
        <input
          id="pay-proof"
          name="proof"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          aria-describedby="pay-proof-hint"
          className="block w-full text-sm file:me-3 file:rounded-full file:border file:border-navy-900 file:bg-white file:px-4 file:py-2 file:text-sm file:text-navy-900"
        />
      </Field>
      <SubmitButton pending={pending} label={t.send} pendingLabel={t.sending} />
    </form>
  );
}

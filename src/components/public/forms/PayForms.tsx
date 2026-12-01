"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { manualPaymentAction, payPalAction, type PayActionState } from "@/app/[locale]/(site)/pay/actions";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import { Field, FormAlert, inputClass, SubmitButton } from "./shared";

type Method = { code: string; label: string; instructions: string; allowsDeposit: boolean };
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
  useEffect(() => {
    if (state.status === "redirect") window.location.assign(state.url);
  }, [state]);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="locale" value={props.locale} />
      <input type="hidden" name="reference" value={props.reference} />
      <input type="hidden" name="k" value={props.k} />
      {state.status === "error" && <FormAlert tone="error">{t.errors[state.error]}</FormAlert>}
      <AmountChoice name="paypal" t={t} money={props.money} deposit={!!props.deposit && props.method.allowsDeposit} />
      <SubmitButton pending={pending || state.status === "redirect"} label={t.paypalButton} pendingLabel={t.redirecting} />
      <p className="text-sm text-grey-500">{t.secure}</p>
    </form>
  );
}

export function ManualPaymentForm(props: Props) {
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
      {methods.length > 1 ? (
        <Field id="pay-method" label={t.method}>
          <select id="pay-method" name="method" value={code} onChange={(e) => setCode(e.target.value)} className={inputClass}>
            {methods.map((m) => (
              <option key={m.code} value={m.code}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <input type="hidden" name="method" value={method.code} />
      )}
      <div className="border border-grey-200 bg-ivory-50 p-4">
        <p className="text-sm font-medium text-navy-900">
          {t.details}: {method.label}
        </p>
        <p className="mt-2 whitespace-pre-line text-sm text-charcoal-900" dir="auto">
          {method.instructions}
        </p>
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
          className="block w-full text-sm file:me-3 file:rounded-[2px] file:border file:border-navy-900 file:bg-white file:px-4 file:py-2 file:text-sm file:text-navy-900"
        />
      </Field>
      <SubmitButton pending={pending} label={t.send} pendingLabel={t.sending} />
    </form>
  );
}

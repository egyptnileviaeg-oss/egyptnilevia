"use client";

import { useActionState, useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { areaClass, hintText, inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { saveBankAccountsAction, savePaymentMethodAction, setPrepaymentAction } from "../../payments/actions";

type Method = {
  code: string;
  enabled: boolean;
  sortOrder: number;
  allowsDeposit: boolean;
  translations: Record<string, { label: string; instructions: string }>;
};

export function PrepaymentForm({ value }: { value: boolean }) {
  const [state, action, pending] = useActionState(setPrepaymentAction, { status: "idle" } as ActionState);
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-5 shadow-card"
    >
      <h2 className="font-semibold text-admin-900">Payment before confirmation</h2>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="value" defaultChecked={value} className="mt-0.5 size-4" />
        <span>
          New bookings wait for payment (or the deposit) before they are confirmed. Places are held for the
          payment time set under General settings; unpaid bookings are cancelled after it. When off, bookings
          are confirmed and paid as arranged.
        </span>
      </label>
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : "Save"}
      </button>
      <Message state={state} />
    </form>
  );
}

const NEEDS_DETAILS = new Set(["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH"]);

export function MethodForm({
  method,
  name,
  langs,
  paypalReady,
}: {
  method: Method;
  name: string;
  langs: { code: string; name: string }[];
  paypalReady: boolean;
}) {
  const [enabled, setEnabled] = useState(method.enabled);
  const [sortOrder, setSortOrder] = useState(String(method.sortOrder));
  const [allowsDeposit, setAllowsDeposit] = useState(method.allowsDeposit);
  const [texts, setTexts] = useState(method.translations);
  const [lang, setLang] = useState("en");
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const t = texts[lang] ?? { label: "", instructions: "" };
  const set = (k: "label" | "instructions", v: string) => setTexts({ ...texts, [lang]: { ...t, [k]: v } });
  const id = `pm-${method.code}`;
  const save = () =>
    start(async () =>
      setState(
        await savePaymentMethodAction(method.code, {
          enabled,
          sortOrder,
          allowsDeposit,
          translations: texts,
        }),
      ),
    );
  const missing = langs.filter(
    (l) => !texts[l.code]?.label || (NEEDS_DETAILS.has(method.code) && !texts[l.code]?.instructions),
  );
  return (
    <section
      aria-labelledby={`${id}-h`}
      className="flex flex-col gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-h`} className="font-semibold text-admin-900">
          {name}
        </h2>
        <span className={enabled ? "text-sm text-success-600" : "text-sm text-grey-500"}>
          {enabled ? "Shown to travellers" : "Off"}
        </span>
      </div>
      {method.code === "PAYPAL" && !paypalReady && (
        <p className={hintText}>PayPal keys are not set yet, so PayPal cannot be switched on.</p>
      )}
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4"
          />
          Offer this method
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={allowsDeposit}
            onChange={(e) => setAllowsDeposit(e.target.checked)}
            className="size-4"
          />
          Allow paying only the deposit
        </label>
        <label className="flex items-center gap-2">
          Order
          <input
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            inputMode="numeric"
            className={`${inputClass} w-16`}
            aria-label={`${name} order`}
          />
        </label>
      </div>
      <div role="tablist" aria-label={`${name} language`} className="flex flex-wrap gap-1">
        {langs.map((l) => (
          <button
            key={l.code}
            type="button"
            role="tab"
            aria-selected={lang === l.code}
            onClick={() => setLang(l.code)}
            className="rounded-full border border-grey-200 px-3 py-1 text-sm aria-selected:border-admin-900 aria-selected:bg-admin-900 aria-selected:text-white"
          >
            {l.name}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Name shown to travellers</span>
        <input
          value={t.label}
          onChange={(e) => set("label", e.target.value)}
          maxLength={80}
          className={inputClass}
          dir="auto"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>
          {NEEDS_DETAILS.has(method.code)
            ? "Payment details (account name, IBAN, wallet number…)"
            : "Note for travellers (optional)"}
        </span>
        <textarea
          value={t.instructions}
          onChange={(e) => set("instructions", e.target.value)}
          rows={4}
          maxLength={2000}
          className={areaClass}
          dir="auto"
        />
      </label>
      {missing.length > 0 && (
        <p className={hintText}>
          Not complete in: {missing.map((l) => l.name).join(", ")}. Travellers reading those languages see the
          English text.
        </p>
      )}
      <button type="button" onClick={save} disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : `Save ${name}`}
      </button>
      <Message state={state} />
    </section>
  );
}

type Account = { bankName: string; holder: string; accountNumber: string; iban: string; swift: string; currency: string };
const blankAccount: Account = { bankName: "", holder: "", accountNumber: "", iban: "", swift: "", currency: "USD" };

/** Bank accounts shown at checkout for bank transfers (D-068). */
export function BankAccountsForm({ initial }: { initial: Account[] }) {
  const [rows, setRows] = useState<Account[]>(initial);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const set = (i: number, k: keyof Account, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const field = (i: number, k: keyof Account, label: string) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      <input value={rows[i][k]} onChange={(e) => set(i, k, e.target.value)} className={inputClass} dir="ltr" />
    </label>
  );
  return (
    <section aria-labelledby="bank-h" className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
      <h2 id="bank-h" className="text-base font-semibold text-admin-900">
        Bank accounts for transfers
      </h2>
      <p className={hintText}>
        Shown on the checkout page when Bank transfer is on, for example a US dollar account and an Egyptian pound
        account. Travellers see every account listed here.
      </p>
      <ul className="mt-4 flex flex-col gap-4">
        {rows.map((_, i) => (
          <li key={i} className="rounded-lg border border-grey-200 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {field(i, "bankName", "Bank name")}
              {field(i, "holder", "Account holder")}
              <label className="flex flex-col gap-1">
                <span className={labelText}>Currency</span>
                <select value={rows[i].currency} onChange={(e) => set(i, "currency", e.target.value)} className={inputClass}>
                  <option value="USD">US dollar (USD)</option>
                  <option value="EGP">Egyptian pound (EGP)</option>
                  <option value="EUR">Euro (EUR)</option>
                </select>
              </label>
              {field(i, "accountNumber", "Account number")}
              {field(i, "iban", "IBAN")}
              {field(i, "swift", "SWIFT / BIC")}
            </div>
            <button type="button" onClick={() => setRows(rows.filter((__, j) => j !== i))} className="mt-3 text-sm text-danger-600 underline">
              Remove this account
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setRows([...rows, { ...blankAccount }])} className="rounded-lg border border-grey-300 px-4 py-2 text-sm font-medium">
          {rows.length ? "Add another bank account" : "Add a bank account"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setState(await saveBankAccountsAction(rows)))}
          className={primaryButton}
        >
          {pending ? "Saving…" : "Save bank accounts"}
        </button>
      </div>
      <Message state={state} />
    </section>
  );
}

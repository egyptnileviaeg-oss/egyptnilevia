import { Banknote, Landmark } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Accepted payment methods in the footer (D-067). Only methods switched on in Dashboard → Payments
 * appear. Card marks show only while PayPal is on, because PayPal's checkout is what takes cards.
 */
const card = "flex h-8 min-w-12 items-center justify-center rounded-md bg-white px-2 shadow-sm";

const marks: Record<string, { label: string; node: ReactNode }[]> = {
  PAYPAL: [
    { label: "Visa", node: <span className="text-[0.95rem] font-black tracking-tight text-[#1a1f71] italic">VISA</span> },
    {
      label: "Mastercard",
      node: (
        <svg viewBox="0 0 38 24" className="h-5 w-auto" aria-hidden>
          <circle cx="14" cy="12" r="9" fill="#eb001b" />
          <circle cx="24" cy="12" r="9" fill="#f79e1b" />
          <path d="M19 4.4a9 9 0 0 1 0 15.2 9 9 0 0 1 0-15.2z" fill="#ff5f00" />
        </svg>
      ),
    },
    { label: "American Express", node: <span className="rounded-sm bg-[#2e77bc] px-1 text-[0.62rem] font-bold tracking-wide text-white">AMEX</span> },
    {
      label: "PayPal",
      node: (
        <span className="text-[0.85rem] font-bold italic">
          <span className="text-[#003087]">Pay</span>
          <span className="text-[#0070e0]">Pal</span>
        </span>
      ),
    },
  ],
  BANK_TRANSFER: [{ label: "Bank transfer", node: <Landmark aria-hidden className="size-4 text-navy-900" /> }],
  INSTAPAY: [{ label: "InstaPay", node: <span className="text-[0.72rem] font-bold text-[#4b1e78]">InstaPay</span> }],
  VODAFONE_CASH: [{ label: "Vodafone Cash", node: <span className="text-[0.68rem] font-bold text-[#e60000]">Vodafone Cash</span> }],
  CASH_ON_SITE: [{ label: "Cash", node: <Banknote aria-hidden className="size-4 text-navy-900" /> }],
};

/** A row of marks, e.g. ["Visa","Mastercard"] or ["PayPal"], for the checkout page. */
export function PaymentLogos({ labels, className = "" }: { labels: string[]; className?: string }) {
  const all = Object.values(marks).flat();
  const items = labels.flatMap((l) => all.filter((m) => m.label === l));
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {items.map((m) => (
        <li key={m.label} className={`${card} ring-1 ring-grey-200`} title={m.label}>
          {m.node}
          <span className="sr-only">{m.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Logos of one way to pay (checkout). Bank transfer and cash show an icon with their name. */
export function MethodLogos({ code, names }: { code: string; names: { bank: string; cash: string } }) {
  const items = marks[code] ?? [];
  const name = code === "BANK_TRANSFER" ? names.bank : code === "CASH_ON_SITE" ? names.cash : null;
  return (
    <span className="flex flex-wrap items-center gap-2">
      {items.map((m) => (
        <span key={m.label} className={`${card} ring-1 ring-grey-200`} title={m.label}>
          {m.node}
          {!name && <span className="sr-only">{m.label}</span>}
        </span>
      ))}
      {name && <span className="font-medium text-navy-900">{name}</span>}
    </span>
  );
}

export function PaymentMarks({ codes, title }: { codes: string[]; title: string }) {
  const items = codes.flatMap((c) => marks[c] ?? []);
  if (items.length === 0) return null;
  return (
    <div className="border-t border-white/10">
      <div className="container-page flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:gap-6">
        <h2 className="text-[0.72rem] font-semibold tracking-[0.2em] text-gold-500 uppercase rtl:tracking-normal">{title}</h2>
        <ul className="flex flex-wrap gap-2">
          {items.map((m) => (
            <li key={m.label} className={card} title={m.label}>
              {m.node}
              <span className="sr-only">{m.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

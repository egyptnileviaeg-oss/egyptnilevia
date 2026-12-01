import { Decimal } from "@prisma/client/runtime/index-browser";

/**
 * Payment status of a booking, derived only from its payment and refund records (D-055). Nothing else
 * writes `amountPaid`, `amountRefunded` or `paymentStatus`. Pure so it can be unit tested.
 */
export type LedgerPaymentStatus =
  | "UNPAID"
  | "DEPOSIT_PAID"
  | "PARTIALLY_PAID"
  | "FULLY_PAID"
  | "REFUND_PENDING"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

type Amount = { toString(): string };
export type LedgerInput = {
  total: Amount;
  depositDue: Amount | null;
  payments: { status: string; amount: Amount }[];
  refunds: { status: string; amount: Amount }[];
};
export type Ledger = {
  amountPaid: string;
  amountRefunded: string;
  /** Paid minus refunded. */
  net: string;
  /** What is still owed (never negative). */
  balance: string;
  paymentStatus: LedgerPaymentStatus;
  /** True once the deposit (or the total, when there is no deposit) is covered. */
  enoughToConfirm: boolean;
};

const PENDING_REFUND = new Set(["REQUESTED", "APPROVED", "PROCESSING"]);
const sum = (rows: { amount: Amount }[]) =>
  rows.reduce((s, r) => s.plus(r.amount.toString()), new Decimal(0));

export function deriveLedger(input: LedgerInput): Ledger {
  const total = new Decimal(input.total.toString());
  const deposit = input.depositDue ? new Decimal(input.depositDue.toString()) : null;
  const paid = sum(input.payments.filter((p) => p.status === "COMPLETED"));
  const refunded = sum(input.refunds.filter((r) => r.status === "COMPLETED"));
  const net = paid.minus(refunded);
  const balance = Decimal.max(total.minus(net), 0);
  let paymentStatus: LedgerPaymentStatus;
  if (input.refunds.some((r) => PENDING_REFUND.has(r.status))) paymentStatus = "REFUND_PENDING";
  else if (refunded.gt(0)) paymentStatus = refunded.gte(paid) ? "REFUNDED" : "PARTIALLY_REFUNDED";
  else if (paid.lte(0)) paymentStatus = "UNPAID";
  else if (net.gte(total)) paymentStatus = "FULLY_PAID";
  else if (deposit && net.gte(deposit)) paymentStatus = "DEPOSIT_PAID";
  else paymentStatus = "PARTIALLY_PAID";
  const needed = deposit && deposit.lt(total) ? deposit : total;
  return {
    amountPaid: paid.toFixed(2),
    amountRefunded: refunded.toFixed(2),
    net: net.toFixed(2),
    balance: balance.toFixed(2),
    paymentStatus,
    enoughToConfirm: total.lte(0) || net.gte(needed),
  };
}

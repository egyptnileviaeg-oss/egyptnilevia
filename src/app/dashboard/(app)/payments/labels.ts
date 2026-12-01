export { METHOD_LABEL, PAYMENT_STATUS_LABEL, REFUND_STATUS_LABEL } from "@/server/modules/payments/staff";

export const PAYMENT_STATE_LABEL: Record<string, string> = {
  UNPAID: "Not paid",
  DEPOSIT_PAID: "Deposit paid",
  PARTIALLY_PAID: "Partly paid",
  FULLY_PAID: "Paid in full",
  REFUND_PENDING: "Refund in progress",
  PARTIALLY_REFUNDED: "Partly refunded",
  REFUNDED: "Refunded",
  FAILED: "Payment failed",
};

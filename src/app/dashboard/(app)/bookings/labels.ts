export const BOOKING_STATUS_LABEL: Record<string, string> = {
  PENDING: "Request (awaiting confirmation)",
  AWAITING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

export const SEAT_LABEL: Record<string, string> = {
  NONE: "No places taken",
  HELD: "Places held",
  RESERVED: "Places reserved",
};

export const EVENT_LABEL: Record<string, string> = {
  created: "Booked",
  assigned: "Assigned",
  edited: "Details changed",
  confirmed: "Confirmed",
  accepted_awaiting_payment: "Accepted, waiting for payment",
  cancelled: "Cancelled",
  payment_expired: "Cancelled: payment not received in time",
  hold_expired: "Hold expired, places released",
  started: "Travel started",
  completed: "Completed",
  paid_confirmed: "Confirmed: payment received",
  payment_submitted: "Traveller sent payment details",
  payment_approved: "Payment approved",
  payment_rejected: "Payment rejected",
  payment_recorded: "Payment recorded by staff",
  refund: "Refund",
  refunded: "Refunded in full",
};

export const cairo = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});
export const day = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${d}T00:00:00Z`),
  );
export const usd = (amount: string, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount as unknown as number);

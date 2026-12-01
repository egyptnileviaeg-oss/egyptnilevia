import { describe, expect, it } from "vitest";
import { deriveLedger } from "@/server/modules/payments/ledger-rules";

const pay = (amount: string, status = "COMPLETED") => ({ amount, status });

describe("payment status comes only from the ledger", () => {
  it("covers unpaid, deposit, part and full payment", () => {
    const base = { total: "100.00", depositDue: "20.00", refunds: [] };
    expect(deriveLedger({ ...base, payments: [] })).toMatchObject({
      paymentStatus: "UNPAID",
      balance: "100.00",
      enoughToConfirm: false,
    });
    expect(deriveLedger({ ...base, payments: [pay("10.00")] })).toMatchObject({
      paymentStatus: "PARTIALLY_PAID",
      enoughToConfirm: false,
    });
    expect(deriveLedger({ ...base, payments: [pay("20.00")] })).toMatchObject({
      paymentStatus: "DEPOSIT_PAID",
      balance: "80.00",
      enoughToConfirm: true,
    });
    expect(deriveLedger({ ...base, payments: [pay("20.00"), pay("80.00")] })).toMatchObject({
      paymentStatus: "FULLY_PAID",
      balance: "0.00",
    });
  });

  it("ignores payments that are not received", () => {
    const l = deriveLedger({
      total: "50",
      depositDue: null,
      payments: [
        pay("50", "PENDING_VERIFICATION"),
        pay("50", "REJECTED"),
        pay("50", "CREATED"),
        pay("50", "FAILED"),
      ],
      refunds: [],
    });
    expect(l).toMatchObject({ paymentStatus: "UNPAID", amountPaid: "0.00", enoughToConfirm: false });
  });

  it("needs the full amount when there is no deposit, and tracks refunds", () => {
    expect(
      deriveLedger({ total: "100", depositDue: null, payments: [pay("99.99")], refunds: [] }).enoughToConfirm,
    ).toBe(false);
    const paid = { total: "100", depositDue: null, payments: [pay("100")] };
    expect(deriveLedger({ ...paid, refunds: [{ amount: "30", status: "PROCESSING" }] }).paymentStatus).toBe(
      "REFUND_PENDING",
    );
    expect(deriveLedger({ ...paid, refunds: [{ amount: "30", status: "COMPLETED" }] })).toMatchObject({
      paymentStatus: "PARTIALLY_REFUNDED",
      net: "70.00",
      balance: "30.00",
    });
    expect(
      deriveLedger({
        ...paid,
        refunds: [
          { amount: "100", status: "COMPLETED" },
          { amount: "5", status: "REJECTED" },
        ],
      }).paymentStatus,
    ).toBe("REFUNDED");
  });

  it("uses exact decimals", () => {
    const l = deriveLedger({
      total: "0.30",
      depositDue: null,
      payments: [pay("0.10"), pay("0.20")],
      refunds: [],
    });
    expect(l).toMatchObject({ paymentStatus: "FULLY_PAID", amountPaid: "0.30", balance: "0.00" });
  });
});

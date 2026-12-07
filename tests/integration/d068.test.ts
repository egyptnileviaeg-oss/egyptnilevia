import { beforeEach, describe, expect, it } from "vitest";
import { readBookingProduct } from "@/server/modules/booking";
import { savePrices } from "@/server/modules/catalog-admin/products";
import { readBankAccounts, saveBankAccounts } from "@/server/modules/payments";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";
import { makeProduct } from "../support/booking-fixtures";

beforeEach(resetDatabaseRows);

const row = (amount: string, min = "", max = "") => ({
  label: "", paxType: "ADULT", amount, minGroupSize: min, maxGroupSize: max, validFrom: "", validTo: "", priority: 0,
});

describe("group price bands and checkout (D-068)", () => {
  it("saves group bands, refuses overlaps and shows the bands on the website", async () => {
    const { actor } = await makeStaff(["admin"]);
    const p = await makeProduct({ rule: false });
    await expect(savePrices(actor, p.id, [row("100"), row("80", "1", "5"), row("70", "4", "10")])).rejects.toThrow(/overlap/);
    await savePrices(actor, p.id, [row("100"), row("80", "1", "5"), row("70", "6", "10")]);
    const b = await readBookingProduct("en", p.slug());
    expect(b?.groupBands).toEqual([
      { min: 1, max: 5, amount: "80" },
      { min: 6, max: 10, amount: "70" },
    ]);
    // A priced product books online even without scheduled departures.
    expect(b?.bookable).toBe(true);
    expect(b?.usesDepartures).toBe(false);
  });

  it("keeps several bank accounts for transfers, for staff with settings rights only", async () => {
    const { actor } = await makeStaff(["admin"]);
    const accounts = [
      { bankName: "Bank A", holder: "Egypt Nilevia", accountNumber: "", iban: "EG380019000500000000263180002", swift: "NBEGEGCX", currency: "USD" },
      { bankName: "Bank B", holder: "Egypt Nilevia", accountNumber: "1234567890", iban: "", swift: "", currency: "EGP" },
    ];
    await saveBankAccounts(actor, accounts);
    expect((await readBankAccounts()).map((a) => a.currency)).toEqual(["USD", "EGP"]);
    await expect(saveBankAccounts(actor, [{ ...accounts[0], iban: "", accountNumber: "" }])).rejects.toThrow();
    const { actor: viewer } = await makeStaff(["read_only"]);
    await expect(saveBankAccounts(viewer, [])).rejects.toBeInstanceOf(AuthorizationError);
  });
});

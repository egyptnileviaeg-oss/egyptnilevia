import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { listIntegrations, saveIntegration } from "@/server/modules/integrations/store";
import { seal, unseal } from "@/server/modules/integrations/secrets";
import { paypalConfig } from "@/server/modules/payments/paypal";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { overviewExtras } from "@/server/modules/admin/overview";
import { readPeriod } from "@/server/modules/admin/reports";
import { makeStaff, resetDatabaseRows } from "../support/auth-helpers";

beforeEach(async () => {
  await resetDatabaseRows();
  await db.companySetting.deleteMany({ where: { key: { startsWith: "integration." } } });
});

describe("integration secrets", () => {
  it("encrypts and decrypts, and rejects tampering", () => {
    const s = seal("top-secret-value");
    expect(s).not.toContain("top-secret");
    expect(unseal(s)).toBe("top-secret-value");
    expect(unseal(`${s.slice(0, -2)}xx`)).toBeNull();
  });
});

describe("integrations", () => {
  it("saves keys encrypted, never returns the secret, and needs settings:manage", async () => {
    const { actor } = await makeStaff(["admin"]);
    const readOnly = await makeStaff(["read_only"]);
    await saveIntegration(actor, "paypal", {
      enabled: true,
      mode: "sandbox",
      clientId: "dash-client-id-0001",
      clientSecret: "dash-secret-value-0001",
      webhookId: "WH-12345",
    });
    const row = await db.companySetting.findUnique({ where: { key: "integration.paypal" } });
    expect(JSON.stringify(row?.value)).not.toContain("dash-secret-value-0001");
    const list = await listIntegrations(actor);
    expect(JSON.stringify(list)).not.toContain("dash-secret-value-0001");
    expect(list.find((i) => i.id === "paypal")?.fields.find((f) => f.name === "clientSecret")?.saved).toBe(
      "Saved, ending in 0001",
    );
    // Dashboard keys win over environment variables.
    expect(await paypalConfig()).toMatchObject({ clientId: "dash-client-id-0001", webhookId: "WH-12345" });
    // Saving again without a secret keeps the saved one; switching off turns PayPal off.
    await saveIntegration(actor, "paypal", {
      enabled: false,
      mode: "sandbox",
      clientId: "dash-client-id-0001",
    });
    expect(await paypalConfig()).toBeNull();
    const audit = await db.auditLog.findFirst({
      where: { action: "integration.update" },
      orderBy: { at: "desc" },
    });
    expect(JSON.stringify(audit)).not.toContain("dash-secret-value-0001");
    await expect(listIntegrations(readOnly.actor)).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("checks formats and required fields", async () => {
    const { actor } = await makeStaff(["admin"]);
    await expect(
      saveIntegration(actor, "google-analytics", { enabled: true, measurementId: "UA-1" }),
    ).rejects.toThrow("does not look right");
    await expect(saveIntegration(actor, "search-console", { enabled: true })).rejects.toThrow(
      "before switching",
    );
    await saveIntegration(actor, "google-analytics", { enabled: true, measurementId: "G-ABC123XYZ" });
    expect((await listIntegrations(actor)).find((i) => i.id === "google-analytics")?.enabled).toBe(true);
  });
});

describe("overview extras", () => {
  it("returns a daily series for the period and leaves out what the role may not see", async () => {
    const { actor } = await makeStaff(["admin"]);
    const period = readPeriod({}, 14);
    const x = await overviewExtras(actor, period);
    expect(x.trend?.points).toHaveLength(14);
    expect(Array.isArray(x.departures)).toBe(true);
    const content = await makeStaff(["content_manager"]);
    const y = await overviewExtras(content.actor, period);
    expect(y.trend).toBeUndefined();
    expect(y.departures).toBeUndefined();
  });
});

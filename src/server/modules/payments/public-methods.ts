import "server-only";
import { db } from "@/server/db";
import { integrationSaved } from "@/server/modules/integrations/store";
import { paypalConfigured } from "./paypal";

/**
 * Payment methods travellers can choose. PayPal shows whenever its keys work: switched on under
 * Settings → Payments, or switched on in Settings → Integrations (the owner turns it on there).
 */
export async function travellerPaymentMethods() {
  const [rows, paypalOn, paypalSaved] = await Promise.all([
    db.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
    paypalConfigured(),
    integrationSaved("paypal"),
  ]);
  return rows.filter((m) => (m.code === "PAYPAL" ? paypalOn && (m.enabled || paypalSaved) : m.enabled));
}

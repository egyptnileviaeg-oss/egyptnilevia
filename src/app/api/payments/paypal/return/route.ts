import { NextResponse } from "next/server";
import { isLocale } from "@/i18n/config";
import { env } from "@/server/env";
import { checkPayToken, settlePayPalOrder } from "@/server/modules/payments";
import { PayPalError } from "@/server/modules/payments/paypal";

/**
 * PayPal sends the traveller back here after approving (`?ref&k&lang&token=<orderId>&PayerID`).
 * The order is captured on the server; the pay page then shows the result. A capture that fails here
 * is retried by the CHECKOUT.ORDER.APPROVED webhook.
 */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const ref = (p.get("ref") ?? "").toUpperCase();
  const k = p.get("k") ?? "";
  const lang = isLocale(p.get("lang")) ? p.get("lang")! : "en";
  const orderId = p.get("token") ?? "";
  if (!/^[A-Z0-9-]{6,20}$/.test(ref) || !checkPayToken(ref, k) || !/^[A-Z0-9]{5,40}$/.test(orderId))
    return new NextResponse("Not found", { status: 404 });
  let result: string;
  try {
    result = await settlePayPalOrder(orderId);
  } catch (e) {
    if (!(e instanceof PayPalError)) throw e;
    console.error("PayPal capture failed", e.status, e.message);
    result = "pending";
  }
  // The public address, not the internal one the proxy forwards to.
  const back = new URL(`/${lang}/pay/${ref}`, env().APP_URL);
  back.searchParams.set("k", k);
  back.searchParams.set("result", result === "unknown" ? "failed" : result);
  return NextResponse.redirect(back, 303);
}

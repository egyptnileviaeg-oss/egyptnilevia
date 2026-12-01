import "server-only";
import { env } from "@/server/env";

/**
 * PayPal Orders v2 over REST (DECISIONS: PayPal). The server creates and captures orders; the browser
 * only approves them on PayPal. A payment counts only after a capture returned COMPLETED, either here
 * or through a verified webhook. Secrets come from the environment only.
 */
export class PayPalError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly issue: string | null,
  ) {
    super(message);
  }
}

export function paypalConfigured(): boolean {
  const e = env();
  return !!(e.PAYPAL_CLIENT_ID && e.PAYPAL_CLIENT_SECRET);
}

const base = () =>
  env().PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

let token: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.expiresAt > Date.now() + 60_000) return token.value;
  const e = env();
  if (!e.PAYPAL_CLIENT_ID || !e.PAYPAL_CLIENT_SECRET)
    throw new PayPalError("PayPal is not configured", 0, null);
  const res = await fetch(`${base()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${e.PAYPAL_CLIENT_ID}:${e.PAYPAL_CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new PayPalError(`PayPal sign-in failed (${res.status})`, res.status, null);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return token.value;
}

/** Test hook: forget the cached access token. */
export function resetPayPalToken() {
  token = null;
}

async function call<T>(method: string, path: string, body?: unknown, requestId?: string): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    details?: { issue?: string }[];
    message?: string;
  };
  if (!res.ok)
    throw new PayPalError(
      json.message ?? `PayPal request failed (${res.status})`,
      res.status,
      json.details?.[0]?.issue ?? null,
    );
  return json;
}

export type PayPalCapture = {
  id: string;
  status: string; // COMPLETED | PENDING | DECLINED | ...
  amount: { value: string; currency_code: string };
};
export type PayPalOrder = {
  id: string;
  status: string; // CREATED | APPROVED | COMPLETED | ...
  links?: { rel: string; href: string }[];
  purchase_units?: { reference_id?: string; payments?: { captures?: PayPalCapture[] } }[];
};

export async function createOrder(input: {
  amount: string;
  currency: string;
  reference: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  locale: string;
  requestId: string;
}): Promise<{ id: string; approveUrl: string }> {
  const order = await call<PayPalOrder>(
    "POST",
    "/v2/checkout/orders",
    {
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: input.reference,
          custom_id: input.reference,
          description: input.description.slice(0, 127),
          amount: { currency_code: input.currency, value: input.amount },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Egypt Nilevia",
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: input.returnUrl,
            cancel_url: input.cancelUrl,
          },
        },
      },
    },
    input.requestId,
  );
  const approve = order.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
  if (!approve) throw new PayPalError("PayPal did not return an approval link", 0, null);
  return { id: order.id, approveUrl: approve };
}

export const getOrder = (id: string) =>
  call<PayPalOrder>("GET", `/v2/checkout/orders/${encodeURIComponent(id)}`);

export const captureOrder = (id: string, requestId: string) =>
  call<PayPalOrder>("POST", `/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {}, requestId);

/** The first capture of an order, if any. */
export function captureOf(order: PayPalOrder): PayPalCapture | null {
  return order.purchase_units?.[0]?.payments?.captures?.[0] ?? null;
}

export const refundCapture = (captureId: string, amount: string, currency: string, requestId: string) =>
  call<{ id: string; status: string }>(
    "POST",
    `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`,
    { amount: { value: amount, currency_code: currency } },
    requestId,
  );

/** Asks PayPal whether a webhook delivery is genuine (verify-webhook-signature API). */
export async function verifyWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const id = env().PAYPAL_WEBHOOK_ID;
  if (!id) return false;
  const h = (k: string) => headers.get(k) ?? "";
  const result = await call<{ verification_status: string }>(
    "POST",
    "/v1/notifications/verify-webhook-signature",
    {
      auth_algo: h("paypal-auth-algo"),
      cert_url: h("paypal-cert-url"),
      transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"),
      transmission_time: h("paypal-transmission-time"),
      webhook_id: id,
      webhook_event: event,
    },
  );
  return result.verification_status === "SUCCESS";
}

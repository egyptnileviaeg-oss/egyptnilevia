import { NextResponse } from "next/server";
import { handlePayPalEvent, paypalConfigured, verifyWebhook } from "@/server/modules/payments";

/** PayPal webhook endpoint. Every delivery is checked with PayPal before anything is recorded. */
export async function POST(request: Request) {
  if (!(await paypalConfigured()))
    return NextResponse.json({ error: "PayPal is not configured" }, { status: 404 });
  const body = await request.text();
  if (body.length > 256_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let event: { id?: unknown; event_type?: unknown; resource?: unknown };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (
    typeof event.id !== "string" ||
    typeof event.event_type !== "string" ||
    typeof event.resource !== "object"
  )
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  if (!(await verifyWebhook(request.headers, event)))
    return NextResponse.json({ error: "Signature not verified" }, { status: 401 });
  const result = await handlePayPalEvent(event as Parameters<typeof handlePayPalEvent>[0]);
  return NextResponse.json({ result });
}

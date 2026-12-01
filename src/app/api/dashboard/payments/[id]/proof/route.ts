import { NextResponse } from "next/server";
import { currentStaffActor } from "@/server/modules/auth/session";
import { paymentProof } from "@/server/modules/payments";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** A traveller's transfer receipt, for staff with `payment:view` only. Never cached. */
export async function GET(_: Request, { params }: RouteContext<"/api/dashboard/payments/[id]/proof">) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  try {
    const file = await paymentProof(actor, (await params).id);
    if (!file) return NextResponse.json({ error: "Not found" }, { status: 404, headers });
    return new NextResponse(new Uint8Array(file.data), {
      headers: {
        ...headers,
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="${file.name}"`,
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    throw e;
  }
}

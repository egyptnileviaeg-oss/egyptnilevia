import "server-only";
import { db } from "@/server/db";
import { getAuth } from "@/server/modules/auth/auth";

/**
 * Ownership check used by the proxy before a portal detail page renders (same reason as D-035: once a
 * page streams, its status is fixed at 200). A booking or support request that is not the signed-in
 * customer's own, or does not exist, is answered with a real 404. Visitors without a customer session
 * pass through: the page itself sends them to sign in.
 */
export type PortalRoute = { kind: "booking" | "ticket"; reference: string };

export function matchPortalRoute(segments: string[]): PortalRoute | null {
  const [area, section, reference, extra] = segments;
  if (area !== "customer" || !reference || extra !== undefined) return null;
  let ref: string;
  try {
    ref = decodeURIComponent(reference).trim().toUpperCase();
  } catch {
    return { kind: section === "support" ? "ticket" : "booking", reference: "" };
  }
  if (section === "bookings") return { kind: "booking", reference: ref };
  if (section === "support" && reference !== "new") return { kind: "ticket", reference: ref };
  return null;
}

export async function portalRecordVisible(headers: Headers, route: PortalRoute): Promise<boolean> {
  const session = await getAuth().api.getSession({ headers });
  const user = session?.user as { id: string; kind?: string } | undefined;
  if (!user || user.kind === "STAFF") return true;
  if (!route.reference) return false;
  const where = { reference: route.reference, customerId: user.id };
  const n =
    route.kind === "booking" ? await db.booking.count({ where }) : await db.supportTicket.count({ where });
  return n > 0;
}

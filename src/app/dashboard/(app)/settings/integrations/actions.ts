"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { IntegrationError, saveIntegration } from "@/server/modules/integrations/store";
import { testPayPal } from "@/server/modules/payments";
import { authorize } from "@/server/modules/rbac/authorize";
import { failure, type ActionState } from "../../action-state";
import { refreshPublicContent } from "../../public-cache";

export async function saveIntegrationAction(
  id: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { actor } = await requireStaff();
  const raw: Record<string, unknown> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") raw[k] = v;
  raw.enabled = form.get("enabled") === "on";
  for (const k of [...form.keys()].filter((k) => k.startsWith("clear_"))) raw[k] = true;
  try {
    await saveIntegration(actor, id, raw);
  } catch (error) {
    if (error instanceof IntegrationError) return { status: "error", message: error.message };
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/settings/integrations");
  return { status: "success", message: "Saved. The website uses the new settings now." };
}

export async function testPayPalAction(): Promise<ActionState> {
  const { actor } = await requireStaff();
  authorize(actor, "settings:manage");
  const problem = await testPayPal();
  return problem
    ? { status: "error", message: problem }
    : { status: "success", message: "PayPal accepted the keys." };
}

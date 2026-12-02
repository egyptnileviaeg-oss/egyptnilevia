"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteCoupon, saveCoupon, setCouponActive } from "@/server/modules/admin/marketing";
import { requireStaff } from "@/server/modules/auth/session";
import { failure, type ActionState } from "../action-state";

const PATH = "/dashboard/marketing/coupons";

export async function saveCouponAction(
  id: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveCoupon(actor, id, {
      ...Object.fromEntries(form),
      active: form.get("active") === "on",
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(PATH);
  redirect(`${PATH}?saved=1`);
}

/** Row menu (bound to the coupon id). */
export async function couponRowAction(id: string, op: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (op === "on" || op === "off") await setCouponActive(actor, id, op === "on");
    else if (op === "delete") await deleteCoupon(actor, id);
    else return { status: "error", message: "Unknown action." };
  } catch (error) {
    return failure(error);
  }
  revalidatePath(PATH);
  return {
    status: "success",
    message: op === "delete" ? "Deleted." : op === "on" ? "Switched on." : "Switched off.",
  };
}

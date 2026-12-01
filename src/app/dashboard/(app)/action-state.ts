import { ZodError } from "zod";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { MediaError } from "@/server/modules/media/library";
import { PaymentError } from "@/server/modules/payments/staff";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { StaffError } from "@/server/modules/staff/staff-service";

export type ActionState =
  { status: "idle" } | { status: "error"; message: string } | { status: "success"; message: string };

/** Turns expected service failures into a message; anything else is a real error and is rethrown. */
export function failure(error: unknown): ActionState {
  if (
    error instanceof StaffError ||
    error instanceof AuthorizationError ||
    error instanceof EditError ||
    error instanceof MediaError ||
    error instanceof PaymentError
  )
    return { status: "error", message: error.message };
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const where = issue?.path.filter((p) => typeof p === "number").map((n) => Number(n) + 1)[0];
    const msg = issue?.message ?? "Check the form.";
    return { status: "error", message: where ? `Row ${where}: ${msg}` : msg };
  }
  throw error;
}

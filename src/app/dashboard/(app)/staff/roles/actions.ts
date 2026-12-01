"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import {
  createRole,
  deleteRole,
  renameRole,
  updateRolePermissions,
} from "@/server/modules/staff/staff-service";
import { failure, type ActionState } from "../../action-state";

export async function saveRoleAction(
  roleId: string | null,
  input: { name: string; description: string; permissions: string[] },
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (roleId) {
      await renameRole(actor, roleId, input);
      await updateRolePermissions(actor, roleId, input.permissions);
    } else await createRole(actor, input);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/staff/roles");
  return {
    status: "success",
    message: roleId ? "Role saved. Staff with this role get the change at their next page." : "Role created.",
  };
}

export async function deleteRoleAction(roleId: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await deleteRole(actor, roleId);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/staff/roles");
  return { status: "success", message: "Role deleted." };
}

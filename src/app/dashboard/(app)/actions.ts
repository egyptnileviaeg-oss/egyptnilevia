"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { staffSignOut } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { addEnquiryNote, setEnquiryStatus } from "@/server/modules/enquiries";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import {
  inviteStaff,
  reactivateStaff,
  revokeInvitation,
  setStaffRoles,
  StaffError,
  suspendStaff,
} from "@/server/modules/staff/staff-service";

export type ActionState =
  { status: "idle" } | { status: "error"; message: string } | { status: "success"; message: string };

/** Turns expected service failures into a message; anything else is a real error and is rethrown. */
function failure(error: unknown): ActionState {
  if (error instanceof StaffError || error instanceof AuthorizationError)
    return { status: "error", message: error.message };
  if (error instanceof ZodError)
    return { status: "error", message: error.issues[0]?.message ?? "Check the form." };
  throw error;
}

export async function signOutAction() {
  await staffSignOut(await headers());
  redirect("/dashboard/sign-in");
}

export async function inviteStaffAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  if (!(await consumeAll([`staff-invite:${actor.userId}`], RATE_LIMITS.staffInvite))) {
    return { status: "error", message: "Too many invitations in the last hour. Try again later." };
  }
  const email = String(form.get("email") ?? "");
  try {
    await inviteStaff(actor, {
      email,
      name: String(form.get("name") ?? "") || undefined,
      roleIds: form.getAll("roleIds").map(String),
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/staff/invitations");
  return { status: "success", message: `Invitation sent to ${email.trim().toLowerCase()}.` };
}

export async function revokeInvitationAction(form: FormData) {
  const { actor } = await requireStaff();
  await revokeInvitation(actor, String(form.get("invitationId") ?? ""));
  revalidatePath("/dashboard/staff/invitations");
}

export async function setSuspendedAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const userId = String(form.get("userId") ?? "");
  const suspend = form.get("suspend") === "1";
  try {
    if (suspend) await suspendStaff(actor, userId);
    else await reactivateStaff(actor, userId);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/staff");
  return {
    status: "success",
    message: suspend ? "Account suspended and signed out everywhere." : "Account reactivated.",
  };
}

export async function setRolesAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await setStaffRoles(actor, String(form.get("userId") ?? ""), form.getAll("roleIds").map(String));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/staff");
  return { status: "success", message: "Roles updated." };
}

export async function setEnquiryStatusAction(form: FormData) {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  await setEnquiryStatus(actor, id, String(form.get("status") ?? ""));
  revalidatePath(`/dashboard/enquiries/${id}`);
  revalidatePath("/dashboard/enquiries");
}

export async function addEnquiryNoteAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  try {
    await addEnquiryNote(actor, id, String(form.get("body") ?? ""));
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/enquiries/${id}`);
  return { status: "success", message: "Note added." };
}

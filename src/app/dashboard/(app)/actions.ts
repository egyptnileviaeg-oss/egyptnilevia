"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { staffSignOut } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { addBookingNote, cancelBooking, confirmBooking } from "@/server/modules/booking";
import { setTicketStatus, staffReply } from "@/server/modules/customer";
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

const BOOKING_ERRORS: Record<string, string> = {
  notFound: "This booking no longer exists.",
  notAllowed: "This booking cannot be changed that way in its current status.",
  noSeats: "The departure no longer has enough places for this booking.",
  changed: "Someone changed this booking a moment ago. Reload and try again.",
  invalid: "Check the form.",
};

function bookingResult(result: { ok: true } | { ok: false; error: string }, done: string): ActionState {
  return result.ok
    ? { status: "success", message: done }
    : { status: "error", message: BOOKING_ERRORS[result.error] ?? "Something went wrong." };
}

export async function confirmBookingAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  let state: ActionState;
  try {
    const r = await confirmBooking(actor, id);
    state = bookingResult(
      r,
      r.ok && r.status === "AWAITING_PAYMENT"
        ? "Accepted. The traveller was asked to pay."
        : "Booking confirmed. The traveller was emailed.",
    );
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/bookings/${id}`);
  return state;
}

export async function cancelBookingAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  let state: ActionState;
  try {
    state = bookingResult(
      await cancelBooking(actor, id, String(form.get("reason") ?? "")),
      "Booking cancelled. The traveller was emailed.",
    );
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/bookings/${id}`);
  return state;
}

export async function addBookingNoteAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  let state: ActionState;
  try {
    state = bookingResult(await addBookingNote(actor, id, String(form.get("body") ?? "")), "Note added.");
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/bookings/${id}`);
  return state;
}

const SUPPORT_ERRORS: Record<string, string> = {
  notFound: "This request no longer exists.",
  invalid: "Write at least 10 characters.",
  notAllowed: "You cannot do that.",
};

export async function supportReplyAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  try {
    const result = await staffReply(actor, id, form.get("body"));
    if (!result.ok) return { status: "error", message: SUPPORT_ERRORS[result.error] };
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/support/${id}`);
  revalidatePath("/dashboard/support");
  return { status: "success", message: `Reply sent ${Date.now()}` };
}

export async function setSupportStatusAction(form: FormData) {
  const { actor } = await requireStaff();
  const id = String(form.get("id") ?? "");
  await setTicketStatus(actor, id, String(form.get("status") ?? ""));
  revalidatePath(`/dashboard/support/${id}`);
  revalidatePath("/dashboard/support");
}

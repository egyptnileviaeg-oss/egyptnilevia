"use server";

import { searchDashboard } from "@/server/modules/admin/search";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "./action-state";
import { disableStaffTwoFactor, staffSignOut } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { addBookingNote, cancelBooking, confirmBooking } from "@/server/modules/booking";
import { setTicketStatus, staffReply } from "@/server/modules/customer";
import { addEnquiryNote, assignEnquiry, EnquiryError, setEnquiryStatus } from "@/server/modules/enquiries";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { changeMyPassword } from "@/server/modules/customer/security";
import {
  inviteStaff,
  addStaffMember,
  reactivateStaff,
  revokeInvitation,
  setStaffRoles,
  suspendStaff,
} from "@/server/modules/staff/staff-service";

export type { ActionState };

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

export type AddStaffState = ActionState & { link?: string };

export async function addStaffAction(_: AddStaffState, form: FormData): Promise<AddStaffState> {
  const { actor } = await requireStaff();
  if (!(await consumeAll([`staff-invite:${actor.userId}`], RATE_LIMITS.staffInvite))) {
    return { status: "error", message: "Too many new staff in the last hour. Try again later." };
  }
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  try {
    const { url } = await addStaffMember(actor, {
      email,
      name: String(form.get("name") ?? ""),
      roleIds: form.getAll("roleIds").map(String),
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/staff/invitations");
    return {
      status: "success",
      message: `${email} has been added. We emailed them a one-time set-up link (valid 72 hours). You can also copy it below and send it yourself.`,
      link: url,
    };
  } catch (error) {
    return failure(error);
  }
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

export async function assignEnquiryAction(id: string, staffId: string | null): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await assignEnquiry(actor, id, staffId);
  } catch (error) {
    if (error instanceof EnquiryError) return { status: "error", message: error.message };
    return failure(error);
  }
  revalidatePath(`/dashboard/enquiries/${id}`);
  revalidatePath("/dashboard/enquiries");
  return { status: "success", message: staffId ? "Enquiry assigned." : "Assignment removed." };
}

/** Row menu on the enquiries list: change status (bound to the enquiry id). */
export async function enquiryRowAction(id: string, status: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await setEnquiryStatus(actor, id, status);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/enquiries");
  return { status: "success", message: "Status updated." };
}

/** Row menu on the support inbox: change status (bound to the request id). */
export async function ticketRowAction(id: string, status: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  let r;
  try {
    r = await setTicketStatus(actor, id, status);
  } catch (error) {
    return failure(error);
  }
  if (!r.ok) return { status: "error", message: "This request could not be updated." };
  revalidatePath("/dashboard/support");
  return { status: "success", message: "Status updated." };
}

const PASSWORD_ERRORS: Record<string, string> = {
  invalidPassword: "Your current password is not correct.",
  passwordTooShort: "Use at least 10 characters for the new password.",
  weakPassword: "This password appears in known data breaches. Choose another one.",
  tooMany: "Too many attempts. Wait a few minutes and try again.",
};

/** My account: change the signed-in staff member's password (other devices are signed out). */
export async function changeStaffPasswordAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  if (form.get("next") !== form.get("confirm"))
    return { status: "error", message: "The new passwords do not match." };
  const r = await changeMyPassword(await headers(), actor.userId, {
    current: form.get("current"),
    next: form.get("next"),
  });
  if (!r.ok)
    return {
      status: "error",
      message: PASSWORD_ERRORS[r.error] ?? "The password could not be changed. Try again.",
    };
  return { status: "success", message: "Password changed. Other devices have been signed out." };
}

/** My account: turn two-step sign-in off (password required). */
export async function disableTwoFactorAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const r = await disableStaffTwoFactor(actor.userId, { password: form.get("password") }, await headers());
  if (!r.ok) return { status: "error", message: r.message };
  revalidatePath("/dashboard/account");
  return {
    status: "success",
    message: "Two-step sign-in is off. You can turn it on again here at any time.",
  };
}

export async function dashboardSearchAction(q: string) {
  const { actor } = await requireStaff();
  return searchDashboard(actor, String(q ?? ""));
}

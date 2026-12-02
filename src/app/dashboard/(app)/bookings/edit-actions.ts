"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import {
  assignBooking,
  BookingEditError,
  bookingIdByReference,
  createBooking,
  updateBookingDetails,
} from "@/server/modules/booking";
import type { Locale } from "@/i18n/config";
import { isLocale } from "@/i18n/config";
import { convertEnquiry, EnquiryError } from "@/server/modules/enquiries";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { failure, type ActionState } from "../action-state";

function editFailure(error: unknown): ActionState {
  if (error instanceof BookingEditError) return { status: "error", message: error.message };
  return failure(error);
}

export async function assignBookingAction(id: string, staffId: string | null): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await assignBooking(actor, id, staffId);
  } catch (error) {
    return editFailure(error);
  }
  revalidatePath(`/dashboard/bookings/${id}`);
  return { status: "success", message: staffId ? "Booking assigned." : "Assignment removed." };
}

/** Assigns up to 100 ticked bookings; each one goes through the same checked, audited service call. */
export async function bulkAssignAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const ids = [...new Set(form.getAll("ids").map(String))].slice(0, 100);
  if (ids.length === 0) return { status: "error", message: "Tick at least one booking first." };
  const staffId = String(form.get("staffId") ?? "") || null;
  let done = 0;
  try {
    for (const id of ids) {
      await assignBooking(actor, id, staffId);
      done++;
    }
  } catch (error) {
    const f = editFailure(error);
    return done
      ? { status: "error", message: `${done} updated, then: ${"message" in f ? f.message : ""}` }
      : f;
  }
  revalidatePath("/dashboard/bookings");
  return {
    status: "success",
    message: `${done} booking${done === 1 ? "" : "s"} ${staffId ? "assigned" : "unassigned"}.`,
  };
}

export async function updateBookingDetailsAction(id: string, payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  let changed: string[];
  try {
    ({ changed } = await updateBookingDetails(actor, id, payload));
  } catch (error) {
    return editFailure(error);
  }
  revalidatePath(`/dashboard/bookings/${id}`);
  return { status: "success", message: changed.length ? "Details saved." : "Nothing changed." };
}

const CREATE_ERRORS: Record<string, string> = {
  invalid: "Check the form: every field marked as required is needed.",
  notFound: "This product is not available for booking.",
  unavailable: "This product cannot be booked for that date.",
  soldOut: "Not enough places left on this departure.",
  dateNotAllowed: "This date cannot be booked (too soon, closed or outside the booking window).",
  coupon: "This coupon cannot be used.",
  travellers: "The traveller names do not match the number of travellers.",
  noAdult: "Add at least one adult.",
  tooFew: "Fewer travellers than this product needs.",
  tooMany: "More travellers than this product allows.",
  noPrice: "This product has no price for these travellers or this date.",
  badOption: "One of the extras is not available.",
};

export type CreateState = ActionState & { bookingId?: string };

export async function createStaffBookingAction(
  locale: string,
  payload: unknown,
  enquiryId?: string,
): Promise<CreateState> {
  const { actor } = await requireStaff();
  const lang: Locale = isLocale(locale) ? locale : "en";
  let result;
  try {
    result = await createBooking(lang, payload, { headers: await headers(), staff: actor });
  } catch (error) {
    return failure(error);
  }
  if (!result.ok)
    return {
      status: "error",
      message: CREATE_ERRORS[result.error] ?? `The booking could not be made (${result.error}).`,
    };
  const bookingId = (await bookingIdByReference(actor, result.booking.reference))!;
  let note = "";
  if (enquiryId) {
    try {
      await convertEnquiry(actor, enquiryId, bookingId);
      revalidatePath(`/dashboard/enquiries/${enquiryId}`);
    } catch (error) {
      // The booking stands; only the link to the enquiry failed.
      note =
        error instanceof EnquiryError || error instanceof AuthorizationError
          ? ` The enquiry was not linked: ${error.message}`
          : "";
      if (!note) throw error;
    }
  }
  revalidatePath("/dashboard/bookings");
  return { status: "success", message: `Booking ${result.booking.reference} created.${note}`, bookingId };
}

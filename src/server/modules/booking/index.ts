import "server-only";

/** Booking engine (Phase 4): availability, pricing, bookings and their status changes. */
export { readBookingProduct, readCustomerContact, type BookingProduct } from "./catalog";
export { generateDepartures, listAvailability, listBookableDepartures } from "./departures";
export {
  addBookingNote,
  cancelBooking,
  confirmBooking,
  runBookingJobs,
  type LifecycleResult,
} from "./lifecycle";
export {
  createBooking,
  quoteSelection,
  type BookingError,
  type BookingInput,
  type CreatedBooking,
  type CreateResult,
  type QuoteResult,
  type Selection,
} from "./service";
export {
  assignableStaff,
  bookingIdByReference,
  getBookingForStaff,
  listBookings,
  productPickupPoints,
  staffBookingOptions,
  type BookingFilter,
} from "./staff";
export { assignBooking, BookingEditError, exportBookingsCsv, updateBookingDetails } from "./staff-edit";
export { BOOKING_STATUSES, type BookingStatus } from "./status";
export type { Quote, QuoteLine } from "./pricing";

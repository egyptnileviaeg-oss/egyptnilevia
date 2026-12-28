import "server-only";
import { payToken } from "@/server/modules/payments/token";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { queueEmail } from "@/server/modules/email/outbox";
import {
  renderEnquiryReceived,
  renderNewsletterConfirm,
  renderStaffEnquiryNotice,
} from "@/server/modules/email/public-templates";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp, normalizeEmail } from "@/server/modules/security/request";
import { hashToken, newToken } from "@/server/modules/security/tokens";
import { BUDGETS, COMFORT_LEVELS, PACES, TRAVELLER_STYLES } from "./constants";

/**
 * Public form use cases: contact and tailor-made enquiries, newsletter double opt-in, booking lookup and
 * saved experiences. Every function validates its input with Zod and applies its own rate limit.
 */
export type FormError = "invalid" | "tooManyRequests";
export type FieldErrors = Record<string, string>;
export type FormResult = { ok: true } | { ok: false; error: FormError; fields?: FieldErrors };

const email = z.email().max(254).transform(normalizeEmail);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);
const country = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .optional()
  .or(z.literal("").transform(() => undefined));
const preferredContact = z.enum(["email", "phone", "whatsapp"]);

/** First problem per field, as the field name → issue code (pages map codes to localized messages). */
function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.code === "too_small" && issue.path[0] === "consent" ? "consent" : issue.code;
  }
  return out;
}

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  phone: optionalText(40),
  preferredContact: preferredContact.default("email"),
  subject: optionalText(200),
  message: z.string().trim().min(10).max(5000),
  productCode: optionalText(32),
  consent: z.literal(true),
});


export const tailorMadeSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email,
    phone: optionalText(40),
    country,
    preferredContact: preferredContact.default("email"),
    destinations: z.array(z.string().max(64)).max(20).default([]),
    arrivalDate: z.iso.date().optional().or(z.literal("").transform(() => undefined)),
    flexibleDates: z.boolean().default(false),
    nights: z.coerce.number().int().min(1).max(60).optional(),
    adults: z.coerce.number().int().min(1).max(50),
    children: z.coerce.number().int().min(0).max(30).default(0),
    infants: z.coerce.number().int().min(0).max(20).default(0),
    travellerStyle: z.enum(TRAVELLER_STYLES).optional(),
    interests: z.array(z.string().max(64)).max(20).default([]),
    comfort: z.enum(COMFORT_LEVELS).optional(),
    pace: z.enum(PACES).optional(),
    budget: z.enum(BUDGETS).optional(),
    occasion: optionalText(200),
    accessibility: optionalText(2000),
    notes: optionalText(5000),
    consent: z.literal(true),
  })
  .refine((v) => !v.arrivalDate || v.arrivalDate >= new Date().toISOString().slice(0, 10), {
    path: ["arrivalDate"],
    message: "past",
  });

type EnquiryContext = { locale: Locale; headers: Headers; sourcePage?: string; honeypot?: string };

async function notify(enquiry: { id: string; type: string; name: string; email: string; locale: string }) {
  const site = new URL(`/${enquiry.locale}`, env().APP_URL).toString();
  await queueEmail({ to: enquiry.email, templateKey: "enquiry.received", ...renderEnquiryReceived(enquiry.locale, site) });
  const staff = await db.companySetting.findUnique({ where: { key: "notifications.enquiryEmail" } });
  const to = typeof staff?.value === "string" && staff.value.includes("@") ? staff.value : null;
  if (to) {
    const url = new URL(`/dashboard/enquiries/${enquiry.id}`, env().APP_URL).toString();
    await queueEmail({
      to,
      templateKey: "enquiry.staff_notice",
      ...renderStaffEnquiryNotice({ type: enquiry.type, name: enquiry.name, url }),
    });
  }
}

async function limited(headers: Headers, kind: string, emailValue: string, rule = RATE_LIMITS.enquiry) {
  return !(await consumeAll([`${kind}:ip:${clientIp(headers)}`, `${kind}:email:${emailValue}`], rule));
}

export async function submitContact(raw: unknown, ctx: EnquiryContext): Promise<FormResult> {
  // Bots fill the hidden field; they get the normal answer and nothing is stored.
  if (ctx.honeypot) return { ok: true };
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (await limited(ctx.headers, "enquiry", v.email)) return { ok: false, error: "tooManyRequests" };
  const product = v.productCode
    ? await db.product.findFirst({ where: { code: v.productCode, status: "PUBLISHED", deletedAt: null }, select: { id: true } })
    : null;
  const enquiry = await db.enquiry.create({
    data: {
      type: product ? "BOOKING" : "CONTACT",
      name: v.name,
      email: v.email,
      phone: v.phone,
      preferredContact: v.preferredContact,
      subject: v.subject,
      message: v.message,
      productId: product?.id,
      sourcePage: ctx.sourcePage?.slice(0, 500),
      locale: ctx.locale,
      consentAt: new Date(),
    },
  });
  await notify(enquiry);
  return { ok: true };
}

export async function submitTailorMade(raw: unknown, ctx: EnquiryContext): Promise<FormResult> {
  if (ctx.honeypot) return { ok: true };
  const parsed = tailorMadeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (await limited(ctx.headers, "enquiry", v.email)) return { ok: false, error: "tooManyRequests" };
  // Only keys that exist are stored, so the dashboard never shows values a visitor typed into the request.
  const [destinations, categories] = await Promise.all([
    db.destination.findMany({ where: { key: { in: v.destinations } }, select: { key: true } }),
    db.category.findMany({ where: { key: { in: v.interests } }, select: { key: true } }),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consent is recorded as consentAt, not stored in data
  const { name, email: e, phone, country: c, preferredContact: pc, notes, consent, ...trip } = v;
  const enquiry = await db.enquiry.create({
    data: {
      type: "TAILOR_MADE",
      name,
      email: e,
      phone,
      country: c,
      preferredContact: pc,
      message: notes,
      sourcePage: ctx.sourcePage?.slice(0, 500),
      locale: ctx.locale,
      consentAt: new Date(),
      data: {
        ...trip,
        // In the visitor's order, without duplicates.
        destinations: [...new Set(v.destinations)].filter((k) => destinations.some((d) => d.key === k)),
        interests: [...new Set(v.interests)].filter((k) => categories.some((c) => c.key === k)),
      },
    },
  });
  await notify(enquiry);
  return { ok: true };
}

export const transferSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email,
    phone: z.string().trim().min(5).max(40),
    preferredContact: preferredContact.default("whatsapp"),
    transferType: optionalText(120),
    mode: z.enum(["car", "bus", "air"]).optional(),
    vehicle: optionalText(120),
    pickup: z.string().trim().min(2).max(200),
    dropoff: z.string().trim().min(2).max(200),
    arrivalDate: z.iso.date(),
    arrivalTime: optionalText(5),
    departureDate: z.iso.date().optional().or(z.literal("").transform(() => undefined)),
    flight: optionalText(40),
    adults: z.coerce.number().int().min(1).max(60),
    children: z.coerce.number().int().min(0).max(40).default(0),
    luggage: z.coerce.number().int().min(0).max(100).default(0),
    notes: optionalText(3000),
    consent: z.literal(true),
  })
  .refine((v) => v.arrivalDate >= new Date().toISOString().slice(0, 10), { path: ["arrivalDate"], message: "past" })
  .refine((v) => !v.departureDate || v.departureDate >= v.arrivalDate, { path: ["departureDate"], message: "past" });

/** A Premium Transfers request: stored as an enquiry with every detail readable in the dashboard. */
export async function submitTransfer(raw: unknown, ctx: EnquiryContext): Promise<FormResult> {
  if (ctx.honeypot) return { ok: true };
  const parsed = transferSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (await limited(ctx.headers, "enquiry", v.email)) return { ok: false, error: "tooManyRequests" };
  const data = {
    "Transfer type": v.transferType,
    "Travel by": v.mode,
    Vehicle: v.vehicle,
    "Pick-up": v.pickup,
    "Drop-off": v.dropoff,
    "Arrival date": v.arrivalDate,
    "Arrival time": v.arrivalTime,
    "Departure date": v.departureDate,
    "Flight number": v.flight,
    Adults: v.adults,
    Children: v.children,
    Suitcases: v.luggage,
  };
  const enquiry = await db.enquiry.create({
    data: {
      type: "GENERAL",
      name: v.name,
      email: v.email,
      phone: v.phone,
      preferredContact: v.preferredContact,
      subject: `Premium transfer: ${v.pickup} → ${v.dropoff}`.slice(0, 200),
      message: v.notes,
      sourcePage: ctx.sourcePage?.slice(0, 500),
      locale: ctx.locale,
      consentAt: new Date(),
      data: Object.fromEntries(Object.entries(data).filter(([, x]) => x !== undefined && x !== "")),
    },
  });
  await notify(enquiry);
  return { ok: true };
}

export const cruiseSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email,
    phone: z.string().trim().min(5).max(40),
    preferredContact: preferredContact.default("whatsapp"),
    /** "tour": a quote request for a tour or excursion without prices (D-072); "cruise": a Nile cruise. */
    kind: z.enum(["cruise", "tour"]).default("cruise"),
    cruise: z.string().trim().min(2).max(200),
    code: optionalText(40),
    category: optionalText(40),
    cabin: optionalText(40),
    startDate: z.iso.date(),
    flexible: z.boolean().default(false),
    adults: z.coerce.number().int().min(1).max(60),
    children: z.coerce.number().int().min(0).max(20).default(0),
    childAges: optionalText(80),
    nationality: optionalText(80),
    notes: optionalText(3000),
    consent: z.literal(true),
  })
  .refine((v) => v.startDate >= new Date().toISOString().slice(0, 10), { path: ["startDate"], message: "past" });

/** A Nile cruise request (cruises have no checkout): stored as an enquiry for the team to quote. */
export async function submitCruise(raw: unknown, ctx: EnquiryContext): Promise<FormResult> {
  if (ctx.honeypot) return { ok: true };
  const parsed = cruiseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (await limited(ctx.headers, "enquiry", v.email)) return { ok: false, error: "tooManyRequests" };
  const tour = v.kind === "tour";
  const product = v.code
    ? await db.product.findFirst({ where: { code: v.code, deletedAt: null }, select: { id: true } })
    : null;
  const data = {
    [tour ? "Tour" : "Cruise"]: v.cruise,
    Code: v.code,
    Category: v.category,
    Cabin: v.cabin,
    "Start date": v.startDate,
    "Flexible dates": v.flexible ? "Yes" : "No",
    Adults: v.adults,
    Children: v.children,
    "Children's ages": v.childAges,
    Nationality: v.nationality,
  };
  const enquiry = await db.enquiry.create({
    data: {
      type: tour ? "BOOKING" : "GENERAL",
      productId: product?.id,
      name: v.name,
      email: v.email,
      phone: v.phone,
      preferredContact: v.preferredContact,
      subject: `${tour ? "Quote request" : "Nile cruise"}: ${v.cruise}`.slice(0, 200),
      message: v.notes,
      sourcePage: ctx.sourcePage?.slice(0, 500),
      locale: ctx.locale,
      consentAt: new Date(),
      data: Object.fromEntries(Object.entries(data).filter(([, x]) => x !== undefined && x !== "")),
    },
  });
  await notify(enquiry);
  return { ok: true };
}

// ───────────── Newsletter (double opt-in) ─────────────

const NEWSLETTER_CONSENT =
  "Consent to receive the Egypt Nilevia newsletter by email; can be withdrawn at any time (unsubscribe link).";

export async function subscribeNewsletter(
  raw: { email: unknown; consent: unknown; honeypot?: string },
  locale: Locale,
  headers: Headers,
): Promise<FormResult> {
  if (raw.honeypot) return { ok: true };
  const parsed = z.object({ email, consent: z.literal(true) }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const e = parsed.data.email;
  if (await limited(headers, "newsletter", e, RATE_LIMITS.newsletter)) return { ok: false, error: "tooManyRequests" };
  const existing = await db.newsletterSubscriber.findUnique({ where: { email: e } });
  // Already subscribed: same answer, no email (does not reveal who is on the list).
  if (existing?.status === "subscribed") return { ok: true };
  const token = newToken();
  const data = {
    locale,
    status: "pending",
    consentText: NEWSLETTER_CONSENT,
    consentAt: new Date(),
    confirmedAt: null,
    unsubscribedAt: null,
    unsubscribeTokenHash: hashToken(token),
  };
  await db.newsletterSubscriber.upsert({ where: { email: e }, create: { email: e, ...data }, update: data });
  const url = new URL(`/${locale}/newsletter/confirm?token=${token}`, env().APP_URL).toString();
  await queueEmail({ to: e, templateKey: "newsletter.confirm", ...renderNewsletterConfirm(locale, url) });
  return { ok: true };
}

/** The token from the confirmation email confirms the subscription; the same token later unsubscribes. */
export async function confirmNewsletter(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const row = await db.newsletterSubscriber.findUnique({ where: { unsubscribeTokenHash: hashToken(token) } });
  if (!row || row.status === "unsubscribed") return false;
  if (row.status === "pending") {
    await db.newsletterSubscriber.update({ where: { id: row.id }, data: { status: "subscribed", confirmedAt: new Date() } });
  }
  return true;
}

export async function unsubscribeNewsletter(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const row = await db.newsletterSubscriber.findUnique({ where: { unsubscribeTokenHash: hashToken(token) } });
  if (!row) return false;
  if (row.status !== "unsubscribed") {
    await db.newsletterSubscriber.update({ where: { id: row.id }, data: { status: "unsubscribed", unsubscribedAt: new Date() } });
  }
  return true;
}

// ───────────── Track booking ─────────────

export type TrackedBooking = {
  reference: string;
  status: string;
  paymentStatus: string;
  travelDate: string;
  title: string | null;
  travellers: number;
  currency: string;
  total: string;
  amountPaid: string;
  /** Pay page key when something can be paid now (the reference and email were both right). */
  payKey: string | null;
};

/**
 * Looks a booking up by reference and contact email. Both must match; the answer for a wrong email is
 * the same as for an unknown reference, and lookups are rate limited per IP.
 */
export async function trackBooking(
  raw: { reference: unknown; email: unknown },
  headers: Headers,
): Promise<{ ok: true; booking: TrackedBooking | null } | { ok: false; error: FormError }> {
  const parsed = z
    .object({ reference: z.string().trim().toUpperCase().min(6).max(20), email })
    .safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (!(await consumeAll([`track:ip:${clientIp(headers)}`, `track:ref:${parsed.data.reference}`], RATE_LIMITS.trackBooking))) {
    return { ok: false, error: "tooManyRequests" };
  }
  const b = await db.booking.findUnique({
    where: { reference: parsed.data.reference },
    include: { _count: { select: { travellers: true } }, lines: { select: { quantity: true, kind: true } } },
  });
  if (!b || normalizeEmail(b.contactEmail) !== parsed.data.email) return { ok: true, booking: null };
  const snapshot = (b.productSnapshot ?? {}) as { title?: unknown };
  const lineTravellers = b.lines.filter((l) => l.kind === "PAX").reduce((n, l) => n + l.quantity, 0);
  return {
    ok: true,
    booking: {
      reference: b.reference,
      status: b.status,
      paymentStatus: b.paymentStatus,
      travelDate: b.travelDate.toISOString().slice(0, 10),
      title: typeof snapshot.title === "string" ? snapshot.title : null,
      travellers: b._count.travellers || lineTravellers,
      currency: b.currency,
      total: b.total.toString(),
      amountPaid: b.amountPaid.minus(b.amountRefunded).toString(),
      payKey:
        ["AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"].includes(b.status) &&
        b.total.minus(b.amountPaid.minus(b.amountRefunded)).gt(0)
          ? payToken(b.reference)
          : null,
    },
  };
}

// ───────────── Open reviews ─────────────

export const openReviewSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  productCode: z.string().trim().min(1).max(32),
  rating: z.coerce.number().int().min(1).max(5),
  message: z.string().trim().min(20).max(4000),
  consent: z.literal(true),
});

/**
 * Review from the public page, without a booking (D-081). It always waits for staff approval, and the email
 * address is only for staff: the website shows the name, rating and text.
 */
export async function submitOpenReview(
  raw: unknown,
  ctx: { locale: Locale; headers: Headers; honeypot?: string },
): Promise<FormResult> {
  if (ctx.honeypot) return { ok: true };
  const parsed = openReviewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (await limited(ctx.headers, "review", v.email)) return { ok: false, error: "tooManyRequests" };
  const product = await db.product.findFirst({
    where: { code: v.productCode, status: "PUBLISHED", deletedAt: null },
    select: { id: true },
  });
  if (!product) return { ok: false, error: "invalid", fields: { productCode: "custom" } };
  await db.review.create({
    data: {
      productId: product.id,
      displayName: v.name,
      email: v.email,
      rating: v.rating,
      body: v.message,
      locale: ctx.locale,
      consentAt: new Date(),
      status: "PENDING",
    },
  });
  return { ok: true };
}

// ───────────── Saved experiences ─────────────

export async function listFavoriteIds(userId: string): Promise<string[]> {
  const rows = await db.favorite.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { productId: true } });
  return rows.map((r) => r.productId);
}

export async function setFavorite(userId: string, productId: string, saved: boolean): Promise<void> {
  if (!saved) {
    await db.favorite.deleteMany({ where: { userId, productId } });
    return;
  }
  const product = await db.product.findFirst({ where: { id: productId, status: "PUBLISHED", deletedAt: null }, select: { id: true } });
  if (!product) return;
  await db.favorite.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId },
    update: {},
  });
}

"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { MethodLogos } from "@/components/site/PaymentMarks";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { createBookingAction, quoteBookingAction } from "@/app/[locale]/(site)/book/actions";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { cn } from "@/lib/cn";
import type { BookingError, BookingProduct, CreatedBooking, Quote } from "@/server/modules/booking";
import { intlLocale, money } from "../format";
import { GroupBands } from "./GroupBands";
import { describedBy, Field, FormAlert, Honeypot, inputClass } from "../forms/shared";

type Pax = { ADULT: number; CHILD: number; INFANT: number };
type Departure = { id: string; date: string; time: string; seatsLeft: number };
type StepKey = "date" | "travellers" | "extras" | "details" | "review";
type Contact = { name: string; email: string; phone: string; country: string };

export type BookingFlowProps = {
  locale: Locale;
  t: Messages["booking"];
  honeypotLabel: string;
  product: BookingProduct;
  prefill: Contact | null;
  countries: { code: string; name: string }[];
  links: { terms: string; signIn: string | null; track: string; more: string };
  /** Cairo date today, "YYYY-MM-DD", from the server so the calendar does not depend on the device clock. */
  today: string;
};

const monthOf = (date: string) => date.slice(0, 7);
function shiftMonth(month: string, by: number) {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}
function lastDay(month: string) {
  const d = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/**
 * The booking steps (FEATURES.md §2): date → travellers → extras → details and pickup → review with
 * promotion code, payment preference and terms → reference and status. Prices shown here always come
 * from the server; the browser only holds the visitor's choices.
 */
export function BookingFlow({ locale, t, honeypotLabel, product, prefill, countries, links, today }: BookingFlowProps) {
  const tag = intlLocale(locale);
  const fmtDate = (d: string, style: "full" | "medium" = "full") =>
    new Intl.DateTimeFormat(tag, { dateStyle: style, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  const steps: StepKey[] = ["date", "travellers", ...(product.options.some((o) => !o.required) ? (["extras"] as const) : []), "details", "review"];
  const [step, setStep] = useState(0);
  const current = steps[step];
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Date
  const [month, setMonth] = useState(monthOf(product.usesDepartures ? today : product.earliestDate));
  const [months, setMonths] = useState<Record<string, Departure[] | "error">>({});
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [departure, setDeparture] = useState<Departure | null>(null);
  const [requestDate, setRequestDate] = useState("");

  // Travellers, extras, details
  const [pax, setPax] = useState<Pax>({ ADULT: Math.max(1, product.minParticipants), CHILD: 0, INFANT: 0 });
  const [extras, setExtras] = useState<Record<string, number>>({});
  const [contact, setContact] = useState<Contact>(prefill ?? { name: "", email: "", phone: "", country: "" });
  const [names, setNames] = useState<string[]>([]);
  const [pickup, setPickup] = useState("");
  const [pickupDetails, setPickupDetails] = useState("");
  const [notes, setNotes] = useState("");

  // Review
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<string | undefined>();
  const [paymentMethod, setPaymentMethod] = useState(product.paymentMethods[0]?.code ?? "");
  const [quote, setQuote] = useState<{ key: string; result: Awaited<ReturnType<typeof quoteBookingAction>> } | null>(null);
  const [error, setError] = useState<BookingError | null>(null);
  const [done, setDone] = useState<CreatedBooking | null>(null);
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  const [submitting, startSubmit] = useTransition();

  const travellerCount = pax.ADULT + pax.CHILD + pax.INFANT;
  const travellerTypes = useMemo(
    () => [
      ...Array.from({ length: pax.ADULT }, (_, i) => ({ type: "ADULT" as const, n: i + 1 })),
      ...Array.from({ length: pax.CHILD }, (_, i) => ({ type: "CHILD" as const, n: i + 1 })),
      ...Array.from({ length: pax.INFANT }, (_, i) => ({ type: "INFANT" as const, n: i + 1 })),
    ],
    [pax],
  );

  const dateChosen = product.usesDepartures ? !!departure : !!requestDate;
  const selection = {
    productId: product.id,
    departureId: product.usesDepartures ? departure?.id : undefined,
    date: product.usesDepartures ? undefined : requestDate || undefined,
    pax,
    options: Object.fromEntries(Object.entries(extras).filter(([, q]) => q > 0)),
    pickupPointId: pickup && pickup !== "other" ? pickup : undefined,
    couponCode: coupon,
    email: contact.email || undefined,
  };
  const selectionKey = JSON.stringify(selection);

  // Calendar months are loaded on demand from the availability endpoint.
  useEffect(() => {
    if (!product.usesDepartures || months[month]) return;
    let cancelled = false;
    const from = month === monthOf(today) ? today : `${month}-01`;
    fetch(`/api/availability?locale=${locale}&product=${product.id}&from=${from}&to=${lastDay(month)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { departures: Departure[] }) => !cancelled && setMonths((m) => ({ ...m, [month]: data.departures })))
      .catch(() => !cancelled && setMonths((m) => ({ ...m, [month]: "error" })));
    return () => {
      cancelled = true;
    };
  }, [month, months, product.usesDepartures, product.id, locale, today]);

  // The price is worked out by the server whenever the choices change (debounced).
  useEffect(() => {
    if (!dateChosen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      quoteBookingAction(locale, JSON.parse(selectionKey)).then((result) => {
        if (!cancelled) setQuote({ key: selectionKey, result });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectionKey, dateChosen, locale]);

  const quoteReady = quote?.key === selectionKey ? quote.result : null;
  const quoteError = quoteReady && !quoteReady.ok ? quoteReady.error : null;
  const q: Quote | null = quoteReady?.ok ? quoteReady.quote : null;

  function focusHeading() {
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function go(to: number) {
    setError(null);
    if (to > step) {
      if (current === "date" && !dateChosen) return setError("invalid");
      if (current === "travellers" && (pax.ADULT < 1 || quoteError)) return setError(pax.ADULT < 1 ? "noAdult" : quoteError);
      if (current === "details") {
        const fieldset = formRef.current?.querySelector<HTMLFieldSetElement>("fieldset[data-step='details']");
        const invalid = fieldset && Array.from(fieldset.querySelectorAll<HTMLInputElement>("input,select,textarea")).find((el) => !el.checkValidity());
        if (invalid) return void invalid.reportValidity();
      }
    }
    setStep(to);
    focusHeading();
  }

  function submit(form: FormData) {
    setError(null);
    const input = {
      ...selection,
      contact: { ...contact, country: contact.country || undefined },
      travellers: travellerTypes.map((tt, i) => ({ fullName: names[i] ?? "", paxType: tt.type })),
      pickupDetails: pickupDetails || undefined,
      notes: notes || undefined,
      paymentMethod: paymentMethod || undefined,
      acceptTerms: form.get("acceptTerms") === "on",
    };
    startSubmit(async () => {
      const result = await createBookingAction(locale, input, String(form.get("website") ?? ""));
      if (result.ok) {
        // Bookings with something to pay go straight to the checkout page (D-068).
        // Only when a payment method is switched on; otherwise the confirmation explains the next step.
        if (result.booking.payPath && product.paymentMethods.length > 0)
          navigate(`${result.booking.payPath}${result.booking.payPath.includes("?") ? "&" : "?"}result=booked`);
        setDone(result.booking);
        window.scrollTo({ top: 0 });
        focusHeading();
        return;
      }
      setError(result.error);
      if (result.error === "soldOut" || result.error === "unavailable" || result.error === "dateNotAllowed") {
        setMonths({});
        setDeparture(null);
        setStep(0);
        focusHeading();
      }
    });
  }

  if (done) {
    const title = done.status === "CONFIRMED" ? t.doneConfirmedTitle : done.status === "AWAITING_PAYMENT" ? t.doneAwaitingTitle : t.doneRequestTitle;
    const body = done.status === "CONFIRMED" ? t.doneConfirmedBody : done.status === "AWAITING_PAYMENT" ? t.doneAwaitingBody : t.doneRequestBody;
    return (
      <section aria-labelledby="booking-done" className="border border-grey-200 bg-ivory-50 p-6 sm:p-10">
        <h2 id="booking-done" ref={headingRef} tabIndex={-1} className="font-display text-3xl text-navy-900 outline-none">
          {title}
        </h2>
        <p className="mt-3 text-grey-700">{interpolate(body, { email: contact.email })}</p>
        <p className="mt-8 text-sm text-grey-500">{t.doneReference}</p>
        <p className="mt-1 font-mono text-3xl tracking-wider text-navy-900" dir="ltr">
          {done.reference}
        </p>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          <Fact label={t.date}>{fmtDate(done.travelDate)}{done.startTime ? `, ${done.startTime}` : ""}</Fact>
          <Fact label={t.travellersLabel}>{travellerCount}</Fact>
          <Fact label={t.total}>{money(done.total, done.currency, locale)}</Fact>
        </dl>
        <p className="mt-6 text-sm text-grey-700">{t.doneKeep}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {done.payPath && (
            <a href={done.payPath} className="inline-flex h-12 items-center rounded-full bg-navy-900 px-6 text-sm font-medium text-ivory-50 hover:bg-navy-700">
              {t.payNow}
            </a>
          )}
          <Link
            href={links.track}
            className={
              done.payPath
                ? "inline-flex h-12 items-center rounded-full border border-navy-900 px-6 text-sm font-medium text-navy-900 hover:bg-white"
                : "inline-flex h-12 items-center rounded-full bg-navy-900 px-6 text-sm font-medium text-ivory-50 hover:bg-navy-700"
            }
          >
            {t.doneTrack}
          </Link>
          <Link href={links.more} className="inline-flex h-12 items-center rounded-full border border-navy-900 px-6 text-sm font-medium text-navy-900 hover:bg-white">
            {t.doneMore}
          </Link>
        </div>
      </section>
    );
  }

  const stepLabel = (k: StepKey) => t.steps[k];
  const errorText = error ? (error === "tooManyRequests" ? t.errors.tooManyRequests : t.errors[error]) : null;
  const isLast = step === steps.length - 1;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form ref={formRef} action={submit} className="relative min-w-0" noValidate={false}>
        <Honeypot label={honeypotLabel} />
        <nav aria-label={t.stepsLabel}>
          <ol className="mb-8 grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
            {steps.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined}>
                <span className={cn("block h-1 rounded-full", i <= step ? "bg-navy-900" : "bg-grey-200")} />
                <span className={cn("mt-2 hidden text-xs sm:block", i === step ? "font-semibold text-navy-900" : "text-grey-500")}>{stepLabel(s)}</span>
              </li>
            ))}
          </ol>
        </nav>
        <p className="text-sm text-grey-500">{interpolate(t.stepOf, { current: step + 1, total: steps.length })}</p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-1 font-display text-3xl text-navy-900 outline-none">
          {stepLabel(current)}
        </h2>

        {errorText && (
          <div className="mt-6">
            <FormAlert tone="error">{errorText}</FormAlert>
          </div>
        )}

        <div className="mt-8">
          {current === "date" &&
            (product.usesDepartures ? (
              <Calendar
                t={t}
                tag={tag}
                month={month}
                today={today}
                data={months[month]}
                chosenDay={chosenDay}
                departure={departure}
                onMonth={(m) => setMonth(m)}
                onDay={(d) => {
                  setChosenDay(d);
                  const list = months[month];
                  const times = Array.isArray(list) ? list.filter((x) => x.date === d) : [];
                  setDeparture(times.length === 1 ? times[0] : null);
                }}
                onDeparture={setDeparture}
                fmtDate={fmtDate}
              />
            ) : (
              <Field id="request-date" label={t.requestDate} hint={t.requestDateHint}>
                <input
                  id="request-date"
                  type="date"
                  required
                  min={product.earliestDate}
                  value={requestDate}
                  onChange={(e) => setRequestDate(e.target.value)}
                  aria-describedby={describedBy("request-date", undefined, t.requestDateHint)}
                  className={cn(inputClass, "max-w-xs")}
                />
              </Field>
            ))}

          {current === "travellers" && (
            <div className="space-y-4">
              <Counter
                id="pax-adult"
                label={t.adults}
                hint={interpolate(t.adultsHint, { age: product.childAgeMax + 1 })}
                value={pax.ADULT}
                min={1}
                max={50}
                t={t}
                onChange={(v) => setPax((p) => ({ ...p, ADULT: v }))}
              />
              <Counter
                id="pax-child"
                label={t.children}
                hint={interpolate(t.childrenHint, { min: product.childAgeMin, max: product.childAgeMax })}
                value={pax.CHILD}
                min={0}
                max={50}
                t={t}
                onChange={(v) => setPax((p) => ({ ...p, CHILD: v }))}
              />
              {(product.minAge == null || product.minAge < product.childAgeMin) && (
                <Counter
                  id="pax-infant"
                  label={t.infants}
                  hint={interpolate(t.infantsHint, { age: product.childAgeMin })}
                  value={pax.INFANT}
                  min={0}
                  max={50}
                  t={t}
                  onChange={(v) => setPax((p) => ({ ...p, INFANT: v }))}
                />
              )}
              <p className="text-sm text-grey-500">
                {product.maxParticipants
                  ? interpolate(t.partyRange, { min: product.minParticipants, max: product.maxParticipants })
                  : interpolate(t.partyMax, { max: 50 })}
                {product.minAge != null && <> {interpolate(t.minAgeNote, { age: product.minAge })}</>}
              </p>
              <GroupBands bands={product.groupBands} currency={product.currency} locale={locale} t={t} group={pax.ADULT + pax.CHILD} />
              {q && Number(q.total) > 0 && (
                <p aria-live="polite" className="text-sm text-navy-900" data-testid="live-total">
                  {t.total}: <strong><bdi>{money(q.total, q.currency, locale)}</bdi></strong>
                </p>
              )}
              {quoteError && ["noAdult", "tooFew", "tooMany", "soldOut", "noPrice"].includes(quoteError) && (
                <p role="alert" className="text-sm text-danger-600">
                  {t.errors[quoteError as keyof typeof t.errors]}
                </p>
              )}
            </div>
          )}

          {current === "extras" && (
            <div className="space-y-4">
              <p className="text-grey-700">{t.extrasIntro}</p>
              <ul className="divide-y divide-grey-200 border-y border-grey-200">
                {product.options.map((o) => {
                  const perPerson = o.pricingModel === "PER_PERSON";
                  const max = perPerson ? Math.min(travellerCount, o.maxQuantity ?? travellerCount) : (o.maxQuantity ?? 1);
                  return (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="font-medium text-navy-900">{o.name}</p>
                        {o.description && <p className="mt-0.5 text-sm text-grey-700">{o.description}</p>}
                        <p className="mt-1 text-sm text-grey-500">
                          <bdi>{money(o.amount, product.currency, locale)}</bdi> {perPerson ? t.perPerson : t.perBooking}
                        </p>
                      </div>
                      {o.required ? (
                        <span className="text-sm text-grey-500">{t.alwaysIncluded}</span>
                      ) : max <= 1 ? (
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={(extras[o.id] ?? 0) > 0}
                            onChange={(e) => setExtras((x) => ({ ...x, [o.id]: e.target.checked ? 1 : 0 }))}
                            className="size-4 accent-navy-900"
                          />
                          <span className="sr-only">{o.name}</span>
                        </label>
                      ) : (
                        <Counter id={`opt-${o.id}`} label={o.name} hideLabel value={Math.min(extras[o.id] ?? 0, max)} min={0} max={max} t={t} onChange={(v) => setExtras((x) => ({ ...x, [o.id]: v }))} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <fieldset data-step="details" hidden={current !== "details"} className="space-y-8">
            <legend className="sr-only">{t.steps.details}</legend>
            {links.signIn && (
              <p className="text-sm text-grey-700">
                {t.signInHint}{" "}
                <Link href={links.signIn} rel="nofollow" className="font-medium text-navy-900 underline underline-offset-2">
                  {t.signIn}
                </Link>
              </p>
            )}
            <div>
              <h3 className="font-semibold text-navy-900">{t.contactTitle}</h3>
              <p className="mt-1 text-sm text-grey-500">{t.contactHint}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field id="contact-name" label={t.fullName}>
                  <input id="contact-name" required minLength={2} maxLength={120} autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className={inputClass} />
                </Field>
                <Field id="contact-email" label={t.email}>
                  <input id="contact-email" type="email" required maxLength={254} autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className={inputClass} dir="ltr" />
                </Field>
                <Field id="contact-phone" label={t.phone}>
                  <input id="contact-phone" type="tel" required minLength={6} maxLength={40} autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className={inputClass} dir="ltr" />
                </Field>
                <Field id="contact-country" label={t.country} optional={t.optional}>
                  <select id="contact-country" autoComplete="country" value={contact.country} onChange={(e) => setContact({ ...contact, country: e.target.value })} className={inputClass}>
                    <option value="">{t.chooseCountry}</option>
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-navy-900">{t.travellerNames}</h3>
              <p className="mt-1 text-sm text-grey-500">{t.travellerNamesHint}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {travellerTypes.map((tt, i) => {
                  const typeLabel = tt.type === "ADULT" ? t.lineAdult : tt.type === "CHILD" ? t.lineChild : t.lineInfant;
                  return (
                    <Field key={`${tt.type}-${tt.n}`} id={`traveller-${i}`} label={interpolate(t.travellerLabel, { type: typeLabel, n: tt.n })}>
                      <input
                        id={`traveller-${i}`}
                        required
                        minLength={2}
                        maxLength={160}
                        value={names[i] ?? ""}
                        onChange={(e) => setNames((list) => Object.assign([...list], { [i]: e.target.value }))}
                        className={inputClass}
                      />
                    </Field>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-navy-900">{t.pickupTitle}</h3>
              <div className="mt-4 grid gap-4">
                {product.pickupPoints.length > 0 && (
                  <Field id="pickup-point" label={t.pickupPoint} optional={t.optional}>
                    <select id="pickup-point" value={pickup} onChange={(e) => setPickup(e.target.value)} className={inputClass}>
                      <option value="">{t.pickupNotListed}</option>
                      {product.pickupPoints.map((pp) => (
                        <option key={pp.id} value={pp.id}>
                          {pp.name}
                          {pp.fee ? ` (+${money(pp.fee, product.currency, locale)})` : ""}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field id="pickup-details" label={t.pickupDetails} optional={t.optional}>
                  <input id="pickup-details" maxLength={500} value={pickupDetails} onChange={(e) => setPickupDetails(e.target.value)} className={inputClass} />
                </Field>
                <Field id="booking-notes" label={t.notes} hint={t.notesHint} optional={t.optional}>
                  <textarea id="booking-notes" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} aria-describedby={describedBy("booking-notes", undefined, t.notesHint)} className={inputClass} />
                </Field>
              </div>
            </div>
          </fieldset>

          {current === "review" && (
            <div className="space-y-8">
              <dl className="grid gap-4 border border-grey-200 p-5 text-sm sm:grid-cols-2">
                <Fact label={t.date}>
                  {fmtDate(departure?.date ?? requestDate)}
                  {departure ? `, ${departure.time}` : ""}
                </Fact>
                <Fact label={t.travellersLabel}>{travellerCount}</Fact>
                <Fact label={t.fullName}>{contact.name}</Fact>
                <Fact label={t.email}>
                  <bdi>{contact.email}</bdi>
                </Fact>
                {(pickup || pickupDetails) && (
                  <Fact label={t.pickupLabel}>
                    {[product.pickupPoints.find((p) => p.id === pickup)?.name, pickupDetails].filter(Boolean).join(" · ")}
                  </Fact>
                )}
              </dl>

              <div>
                <label htmlFor="coupon" className="mb-1.5 block text-sm font-medium text-charcoal-900">
                  {t.coupon} <span className="font-normal text-grey-500">({t.optional})</span>
                </label>
                <div className="flex max-w-md gap-2">
                  <input
                    id="coupon"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setCoupon(couponInput.trim().toUpperCase() || undefined);
                      }
                    }}
                    maxLength={40}
                    className={cn(inputClass, "uppercase")}
                    dir="ltr"
                    aria-describedby="coupon-status"
                  />
                  {coupon ? (
                    <button type="button" onClick={() => { setCoupon(undefined); setCouponInput(""); }} className="h-11 shrink-0 rounded-full border border-grey-300 px-4 text-sm">
                      {t.removeCoupon}
                    </button>
                  ) : (
                    <button type="button" onClick={() => setCoupon(couponInput.trim().toUpperCase() || undefined)} className="h-11 shrink-0 rounded-full border border-navy-900 px-4 text-sm font-medium text-navy-900">
                      {t.applyCoupon}
                    </button>
                  )}
                </div>
                <p id="coupon-status" aria-live="polite" className="mt-1.5 text-sm">
                  {coupon && q?.couponProblem && <span className="text-danger-600">{t.couponProblems[q.couponProblem]}</span>}
                  {coupon && q && !q.couponProblem && q.couponId && <span className="text-success-600">{interpolate(t.couponApplied, { code: coupon })}</span>}
                </p>
              </div>

              <fieldset>
                <legend className="font-semibold text-navy-900">{t.paymentTitle}</legend>
                {product.paymentMethods.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-sm text-grey-700">{t.paymentChoose}</p>
                    {product.paymentMethods.map((m) => (
                      <label key={m.code} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-grey-200 px-4 py-3 text-sm transition-colors hover:border-navy-700 has-[:checked]:border-navy-900 has-[:checked]:bg-ivory-50">
                        <input type="radio" name="paymentMethod" value={m.code} checked={paymentMethod === m.code} onChange={() => setPaymentMethod(m.code)} className="size-4 accent-navy-900" />
                        <MethodLogos code={m.code} names={{ bank: t.methodBank, cash: t.methodCash }} />
                      </label>
                    ))}
                  </div>
                ) : null}
                <p className="mt-3 text-sm text-grey-700">{t.paymentLater}</p>
              </fieldset>

              <div className="flex items-start gap-3">
                <input id="accept-terms" name="acceptTerms" type="checkbox" required className="mt-1 size-4 shrink-0 accent-navy-900" />
                <label htmlFor="accept-terms" className="text-sm text-grey-700">
                  {t.terms}{" "}
                  <Link href={links.terms} target="_blank" className="font-medium text-navy-900 underline underline-offset-2">
                    {t.termsLink}
                  </Link>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="inline-flex h-12 items-center gap-1 rounded-full border border-grey-300 px-5 text-sm font-medium text-charcoal-900 hover:border-navy-900">
              <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t.back}
            </button>
          )}
          {isLast ? (
            <button
              type="submit"
              disabled={submitting || !q}
              className="inline-flex h-12 items-center justify-center rounded-full bg-navy-900 px-6 text-sm font-medium tracking-wide text-ivory-50 transition-colors hover:bg-navy-700 disabled:opacity-60"
            >
              {submitting ? t.submitting : product.bookingMode === "INSTANT" ? t.submitInstant : t.submitRequest}
            </button>
          ) : (
            <button type="button" onClick={() => go(step + 1)} className="inline-flex h-12 items-center gap-1 rounded-full bg-navy-900 px-6 text-sm font-medium tracking-wide text-ivory-50 hover:bg-navy-700">
              {t.continue}
              <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
            </button>
          )}
        </div>
      </form>

      <aside aria-labelledby="booking-summary" className="lg:sticky lg:top-28 lg:self-start">
        <div className="border border-grey-200 bg-ivory-50 p-6">
          <h2 id="booking-summary" className="font-semibold text-navy-900">{t.summary}</h2>
          <p className="mt-1 font-display text-xl text-navy-900">{product.title}</p>
          {dateChosen && (
            <p className="mt-2 text-sm text-grey-700">
              {fmtDate(departure?.date ?? requestDate, "medium")}
              {departure ? `, ${departure.time}` : ""}
            </p>
          )}
          <div aria-live="polite" className="mt-4 text-sm">
            {!dateChosen ? null : !quoteReady ? (
              <p className="text-grey-500">{t.calculating}</p>
            ) : quoteError ? (
              <p className="text-danger-600">{quoteError === "tooManyRequests" ? t.errors.tooManyRequests : t.errors[quoteError]}</p>
            ) : q ? (
              <QuoteTable q={q} t={t} locale={locale} pricingModel={product.pricingModel} />
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-grey-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-navy-900">{children}</dd>
    </div>
  );
}

function Counter({
  id,
  label,
  hint,
  hideLabel,
  value,
  min,
  max,
  t,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  hideLabel?: boolean;
  value: number;
  min: number;
  max: number;
  t: Messages["booking"];
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className={cn(hideLabel && "sr-only")}>
        <p id={`${id}-label`} className="font-medium text-navy-900">{label}</p>
        {hint && <p className="text-sm text-grey-500">{hint}</p>}
      </div>
      <div role="group" aria-labelledby={`${id}-label`} className="flex items-center gap-1">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={interpolate(t.fewer, { label })} className="flex size-10 items-center justify-center rounded-full border border-grey-300 disabled:opacity-40">
          <Minus aria-hidden className="size-4" />
        </button>
        <output id={id} aria-live="polite" className="w-10 text-center font-medium tabular-nums">
          {value}
        </output>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={interpolate(t.more, { label })} className="flex size-10 items-center justify-center rounded-full border border-grey-300 disabled:opacity-40">
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

function Calendar({
  t,
  tag,
  month,
  today,
  data,
  chosenDay,
  departure,
  onMonth,
  onDay,
  onDeparture,
  fmtDate,
}: {
  t: Messages["booking"];
  tag: string;
  month: string;
  today: string;
  data: Departure[] | "error" | undefined;
  chosenDay: string | null;
  departure: Departure | null;
  onMonth: (m: string) => void;
  onDay: (d: string) => void;
  onDeparture: (d: Departure) => void;
  fmtDate: (d: string, style?: "full" | "medium") => string;
}) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const days = Number(lastDay(month).slice(8, 10));
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const available = new Map<string, Departure[]>();
  if (Array.isArray(data)) for (const d of data) available.set(d.date, [...(available.get(d.date) ?? []), d]);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))),
  );
  const title = new Intl.DateTimeFormat(tag, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const times = chosenDay ? (available.get(chosenDay) ?? []) : [];

  return (
    <div className="max-w-md">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onMonth(shiftMonth(month, -1))} disabled={month <= monthOf(today)} aria-label={t.previousMonth} className="flex size-10 items-center justify-center rounded-full border border-grey-300 disabled:opacity-40">
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
        </button>
        <p className="font-semibold text-navy-900" aria-live="polite">{title}</p>
        <button type="button" onClick={() => onMonth(shiftMonth(month, 1))} disabled={month >= shiftMonth(monthOf(today), 13)} aria-label={t.nextMonth} className="flex size-10 items-center justify-center rounded-full border border-grey-300 disabled:opacity-40">
          <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
        </button>
      </div>
      {data === undefined ? (
        <p className="mt-6 text-sm text-grey-500">{t.loadingDates}</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-grey-500" aria-hidden>
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <ul className="mt-1 grid grid-cols-7 gap-1" aria-label={t.chooseDate}>
            {Array.from({ length: lead }, (_, i) => (
              <li key={`lead-${i}`} aria-hidden />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, "0")}`;
              const list = available.get(date);
              const left = list ? Math.max(...list.map((d) => d.seatsLeft)) : 0;
              return (
                <li key={date}>
                  <button
                    type="button"
                    disabled={!list}
                    aria-pressed={chosenDay === date}
                    aria-label={list ? `${fmtDate(date)}, ${interpolate(t.placesLeft, { count: left })}` : fmtDate(date)}
                    onClick={() => onDay(date)}
                    className={cn(
                      "flex aspect-square w-full items-center justify-center rounded-[2px] text-sm tabular-nums",
                      !list
                        ? "text-grey-300"
                        : chosenDay === date
                          ? "border border-navy-900 bg-navy-900 font-medium text-ivory-50"
                          : "border border-grey-300 font-medium text-navy-900 hover:border-navy-900",
                    )}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ul>
          {Array.isArray(data) && data.length === 0 && <p className="mt-4 text-sm text-grey-500">{t.noDatesMonth}</p>}
          {data === "error" && <p className="mt-4 text-sm text-danger-600">{t.errors.invalid}</p>}
        </>
      )}
      {chosenDay && times.length > 0 && (
        <fieldset className="mt-6">
          <legend className="text-sm font-medium text-charcoal-900">{t.chooseTime}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {times.map((d) => (
              <label key={d.id} className="flex items-center gap-2 border border-grey-200 px-4 py-2.5 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-ivory-50">
                <input type="radio" name="departure" value={d.id} checked={departure?.id === d.id} onChange={() => onDeparture(d)} className="size-4 accent-navy-900" />
                <span className="font-medium tabular-nums" dir="ltr">{d.time}</span>
                <span className="text-grey-500">{interpolate(t.placesLeft, { count: d.seatsLeft })}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-grey-500">{t.timesInCairo}</p>
        </fieldset>
      )}
    </div>
  );
}

function QuoteTable({ q, t, locale, pricingModel }: { q: Quote; t: Messages["booking"]; locale: Locale; pricingModel: string }) {
  const m = (v: string) => money(v, q.currency, locale);
  const label = (l: Quote["lines"][number]) => {
    if (l.label && l.kind !== "DISCOUNT") return l.label;
    if (l.kind === "DISCOUNT") return interpolate(t.discount, { code: l.label });
    if (l.kind === "GROUP") return pricingModel === "PRIVATE_FLAT" ? t.linePrivate : t.lineGroup;
    return l.paxType === "CHILD" ? t.lineChild : l.paxType === "INFANT" ? t.lineInfant : t.lineAdult;
  };
  const shown = q.lines.filter((l) => l.kind !== "TAX" && l.kind !== "TAX_INCL");
  const included = q.lines.filter((l) => l.kind === "TAX_INCL");
  return (
    <div>
      <ul className="space-y-2">
        {shown.map((l, i) => (
          <li key={`${l.kind}-${l.refId ?? i}-${l.paxType ?? ""}`} className="flex justify-between gap-4">
            <span className="text-grey-700">
              {label(l)}
              {l.quantity > 1 && (
                <span className="block text-xs text-grey-500">{interpolate(t.lineQuantity, { quantity: l.quantity, amount: m(l.unitAmount) })}</span>
              )}
            </span>
            <bdi className="shrink-0 tabular-nums">{l.lineTotal === "0.00" && l.kind === "PAX" ? t.free : m(l.lineTotal)}</bdi>
          </li>
        ))}
      </ul>
      {q.taxTotal !== "0.00" && (
        <p className="mt-2 flex justify-between border-t border-grey-200 pt-2">
          <span className="text-grey-700">{t.taxes}</span>
          <bdi className="tabular-nums">{m(q.taxTotal)}</bdi>
        </p>
      )}
      <p className="mt-3 flex justify-between border-t border-grey-300 pt-3 text-base font-semibold text-navy-900">
        <span>{t.total}</span>
        <bdi className="tabular-nums">{m(q.total)}</bdi>
      </p>
      {included.map((l) => (
        <p key={l.refId ?? l.label} className="mt-1 text-xs text-grey-500">
          {interpolate(t.includedTax, { name: l.label, amount: m(l.lineTotal) })}
        </p>
      ))}
      {q.depositDue && <p className="mt-1 text-xs text-grey-500">{interpolate(t.depositDue, { amount: m(q.depositDue) })}</p>}
    </div>
  );
}

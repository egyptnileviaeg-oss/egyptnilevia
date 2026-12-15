"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { inputClass, labelText, hintText, Message, primaryButton } from "../../form-bits";
import { createStaffBookingAction, type CreateState } from "../edit-actions";

type Product = {
  id: string;
  title: string;
  code: string;
  bookingMode: string;
  languages: string[];
  pickups: { id: string; name: string }[];
};
type Departure = { id: string; date: string; time: string; seatsLeft?: number; left?: number };

const PAX = [
  ["ADULT", "Adults"],
  ["CHILD", "Children"],
  ["INFANT", "Infants"],
] as const;

type EnquiryPrefill = {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  locale: string;
  productId: string;
  label: string;
};

export function StaffBookingForm({
  products,
  today,
  languageNames,
  enquiry,
}: {
  products: Product[];
  today: string;
  languageNames: Record<string, string>;
  enquiry: EnquiryPrefill | null;
}) {
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  const [productId, setProductId] = useState(
    products.some((p) => p.id === enquiry?.productId) ? enquiry!.productId : "",
  );
  const [departures, setDepartures] = useState<Departure[] | null>(null);
  const [pax, setPax] = useState({ ADULT: 1, CHILD: 0, INFANT: 0 });
  const [state, setState] = useState<CreateState>({ status: "idle" });
  const [pending, start] = useTransition();
  const product = products.find((p) => p.id === productId);

  useEffect(() => {
    if (!product) return;
    const to = new Date(`${today}T00:00:00Z`);
    to.setUTCDate(to.getUTCDate() + 62);
    const params = new URLSearchParams({
      locale: product.languages[0],
      product: product.id,
      from: today,
      to: to.toISOString().slice(0, 10),
    });
    let alive = true;
    fetch(`/api/availability?${params}`)
      .then((r) => (r.ok ? r.json() : { departures: [] }))
      .then((j: { departures: Departure[] }) => alive && setDepartures(j.departures))
      .catch(() => alive && setDepartures([]));
    return () => {
      alive = false;
    };
  }, [product, today]);

  const travellers = PAX.flatMap(([type]) => Array.from({ length: pax[type] }, (_, i) => ({ type, i })));

  return (
    <form
      className="flex max-w-3xl flex-col gap-6 rounded-xl border border-grey-200 bg-white p-6 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        if (!product) return;
        const f = new FormData(e.currentTarget);
        const departureId = String(f.get("departureId") ?? "");
        const payload = {
          productId: product.id,
          ...(departureId ? { departureId } : { date: String(f.get("date") ?? "") }),
          pax,
          pickupPointId: String(f.get("pickupPointId") ?? "") || undefined,
          contact: {
            name: f.get("contactName"),
            email: f.get("contactEmail"),
            phone: f.get("contactPhone"),
            country: String(f.get("contactCountry") ?? "").toUpperCase(),
          },
          travellers: travellers.map((t) => ({
            paxType: t.type,
            fullName: String(f.get(`traveller-${t.type}-${t.i}`) ?? ""),
          })),
          pickupDetails: String(f.get("pickupDetails") ?? "") || undefined,
          notes: String(f.get("notes") ?? "") || undefined,
          acceptTerms: f.get("acceptTerms") === "on",
        };
        start(async () => {
          const r = await createStaffBookingAction(String(f.get("locale") ?? "en"), payload, enquiry?.id);
          setState(r);
          if (r.status === "success" && r.bookingId) navigate(`/dashboard/bookings/${r.bookingId}`);
        });
      }}
    >
      {enquiry && (
        <p className="rounded-md bg-blue-100 p-3 text-sm">
          From the enquiry &ldquo;{enquiry.label}&rdquo;. The enquiry is marked as converted when the booking
          is created.
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className={labelText}>Tour or excursion</span>
        <select
          value={productId}
          onChange={(e) => {
            setProductId(e.target.value);
            setDepartures(null);
          }}
          required
          className={inputClass}
        >
          <option value="">Choose…</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({p.code})
            </option>
          ))}
        </select>
      </label>

      {product && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className={labelText}>Date</legend>
            {departures === null && <p className={hintText}>Loading departures…</p>}
            {departures && departures.length > 0 && (
              <select name="departureId" required className={inputClass} aria-label="Departure">
                {departures.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.date} at {d.time} ({d.seatsLeft ?? d.left} places left)
                  </option>
                ))}
              </select>
            )}
            {departures && departures.length === 0 && product.bookingMode === "ON_REQUEST" && (
              <>
                <input
                  type="date"
                  name="date"
                  min={today}
                  required
                  className={inputClass}
                  aria-label="Requested date"
                />
                <span className={hintText}>
                  No scheduled departures: this becomes a request for that date.
                </span>
              </>
            )}
            {departures && departures.length === 0 && product.bookingMode !== "ON_REQUEST" && (
              <p className="text-sm text-danger-600">
                No bookable departures in the next 62 days. Add a schedule under Availability.
              </p>
            )}
          </fieldset>

          <fieldset className="flex flex-wrap gap-4">
            <legend className={labelText}>Travellers</legend>
            {PAX.map(([type, label]) => (
              <label key={type} className="flex flex-col gap-1 text-sm">
                {label}
                <input
                  type="number"
                  min={type === "ADULT" ? 1 : 0}
                  max={50}
                  value={pax[type]}
                  onChange={(e) =>
                    setPax({ ...pax, [type]: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })
                  }
                  className={`${inputClass} w-24`}
                />
              </label>
            ))}
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={labelText}>Contact name</span>
              <input
                name="contactName"
                defaultValue={enquiry?.name}
                required
                minLength={2}
                maxLength={120}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Contact email</span>
              <input
                type="email"
                name="contactEmail"
                defaultValue={enquiry?.email}
                required
                maxLength={254}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Phone (with country code)</span>
              <input
                name="contactPhone"
                defaultValue={enquiry?.phone}
                required
                minLength={6}
                maxLength={40}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Country code (two letters, optional)</span>
              <input
                name="contactCountry"
                defaultValue={enquiry?.country}
                maxLength={2}
                className={`${inputClass} w-20 uppercase`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Language for the traveller&apos;s emails</span>
              <select
                name="locale"
                defaultValue={
                  enquiry && product.languages.includes(enquiry.locale) ? enquiry.locale : undefined
                }
                className={inputClass}
              >
                {product.languages.map((l) => (
                  <option key={l} value={l}>
                    {languageNames[l] ?? l}
                  </option>
                ))}
              </select>
            </label>
            {product.pickups.length > 0 && (
              <label className="flex flex-col gap-1">
                <span className={labelText}>Pickup point</span>
                <select name="pickupPointId" className={inputClass}>
                  <option value="">None</option>
                  {product.pickups.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className={labelText}>Traveller names (as on their passports)</legend>
            {travellers.map((t, n) => (
              <input
                key={`${t.type}-${t.i}`}
                name={`traveller-${t.type}-${t.i}`}
                required
                minLength={2}
                maxLength={160}
                aria-label={`Traveller ${n + 1} (${t.type.toLowerCase()})`}
                placeholder={`Traveller ${n + 1} (${t.type.toLowerCase()})`}
                className={inputClass}
              />
            ))}
          </fieldset>

          <label className="flex flex-col gap-1">
            <span className={labelText}>Pickup details (hotel, room, flight)</span>
            <input name="pickupDetails" maxLength={500} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Notes from the traveller</span>
            <textarea
              name="notes"
              rows={3}
              maxLength={2000}
              className="rounded-md border border-grey-300 p-2.5 text-sm"
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="acceptTerms" required className="mt-1" /> The traveller has been told
            the price, the cancellation policy and the booking terms, and agrees.
          </label>
          <p className={hintText}>
            Prices come from the product, exactly as on the website. The traveller receives the usual
            confirmation email.
          </p>
        </>
      )}
      <Message state={state} />
      <button type="submit" disabled={pending || !product} className={`${primaryButton} self-start`}>
        {pending ? "Booking…" : "Create booking"}
      </button>
    </form>
  );
}

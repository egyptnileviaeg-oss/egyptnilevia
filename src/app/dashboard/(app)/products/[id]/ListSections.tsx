"use client";

import type { ProductForEdit } from "@/server/modules/catalog-admin/products";
import { hintText } from "../../form-bits";
import { RowsEditor, type Column } from "./RowsEditor";
import { useSection } from "./use-section";

type Props = { p: ProductForEdit; canEdit: boolean };

export function ItinerarySection({
  p,
  canEdit,
  locale,
  languageName,
}: Props & { locale: string; languageName: string }) {
  const s = useSection(p.id, "itinerary", locale);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const initial = p.itinerary.map((x) => ({
    dayNumber: x.dayNumber ?? "",
    startTime: x.startTime,
    title: x.translations[locale]?.title ?? "",
    text: x.translations[locale]?.text ?? "",
  }));
  const columns: Column[] = [
    ...(p.type === "TOUR"
      ? [{ name: "dayNumber", label: "Day", kind: "number" as const, width: "w-20" }]
      : []),
    { name: "startTime", label: "Time", kind: "time", width: "w-28" },
    { name: "title", label: `Stop (${languageName})`, max: 200, dir },
    { name: "text", label: `What happens (${languageName})`, kind: "textarea", max: 2000, dir },
  ];
  return (
    <div className="flex flex-col gap-3">
      <p className={hintText}>
        Times and order are shared by all languages. Texts are saved for {languageName}; other languages keep
        theirs, matched by position.
      </p>
      <RowsEditor
        key={JSON.stringify(initial)}
        caption="Itinerary stops"
        columns={columns}
        initial={initial}
        blank={{ dayNumber: "", startTime: "", title: "", text: "" }}
        addLabel="Add a stop"
        emptyText="No stops yet."
        canEdit={canEdit}
        pending={s.pending}
        state={s.state}
        onSave={(rows) => s.save(rows)}
      />
    </div>
  );
}

/**
 * Prices are always per traveller (owner rule, D-063): an adult, child and infant price in US dollars,
 * with optional season dates. Optional group price bands (D-068) replace the adult price for a range of
 * group sizes (adults plus children).
 */
export function PricesSection({ p, canEdit }: Props) {
  const s = useSection(p.id, "prices");
  const sb = useSection(p.id, "prices");
  const perPerson = p.pricingModel === "PER_PERSON";
  const columns: Column[] = [
    {
      name: "paxType",
      label: "Traveller",
      kind: "select",
      options: [
        { value: "ADULT", label: "Adult" },
        { value: "CHILD", label: "Child" },
        { value: "INFANT", label: "Infant" },
      ],
    },
    { name: "amount", label: "Price per person in US$", kind: "money", width: "w-32" },
    { name: "validFrom", label: "Season from (optional)", kind: "date" },
    { name: "validTo", label: "Season to (optional)", kind: "date" },
  ];
  const isBand = (t: (typeof p.priceTiers)[number]) => t.minGroupSize !== "" || t.maxGroupSize !== "";
  const base = p.priceTiers.filter((t) => !isBand(t));
  const bands = p.priceTiers.filter(isBand);
  const asRow = (t: (typeof p.priceTiers)[number]) => ({ ...t, label: "", minGroupSize: String(t.minGroupSize), maxGroupSize: String(t.maxGroupSize) });
  const bandColumns: Column[] = [
    { name: "minGroupSize", label: "From travellers", kind: "number", width: "w-24" },
    { name: "maxGroupSize", label: "To travellers", kind: "number", width: "w-24" },
    { name: "amount", label: "Band price per person in US$", kind: "money", width: "w-32" },
    { name: "validFrom", label: "Band season from (optional)", kind: "date" },
    { name: "validTo", label: "Band season to (optional)", kind: "date" },
  ];
  const initial = base.map((t) => ({
    paxType: t.paxType || "ADULT",
    amount: t.amount,
    validFrom: t.validFrom,
    validTo: t.validTo,
    priority: t.priority,
  }));
  return (
    <section aria-labelledby="prices-h" className="flex flex-col gap-3">
      <div>
        <h2 id="prices-h" className="text-lg font-semibold text-admin-900">
          Traveller prices in USD
        </h2>
        <p className={hintText}>
          Each price is per person. Add an adult price without season dates; it applies all year. Child and
          infant prices are optional: without a child price children pay the adult price, without an infant
          price infants travel free. A row with season dates replaces the all-year price on those dates.
        </p>
      </div>
      {!perPerson && (
        <p
          role="note"
          className="rounded-xl border border-warning-600/30 bg-warning-50 p-3 text-sm text-grey-700"
        >
          This product still uses an older group price. Save the Settings tab once to switch it to per-person
          prices, then save prices here.
        </p>
      )}
      <RowsEditor
        key={JSON.stringify(p.priceTiers)}
        caption="Traveller prices in USD"
        columns={columns}
        initial={initial}
        blank={{ paxType: "ADULT", amount: "", validFrom: "", validTo: "", priority: 0 }}
        addLabel="Add a price"
        emptyText="No prices yet. The product cannot be published without an adult price."
        canEdit={canEdit}
        pending={s.pending}
        state={s.state}
        onSave={(rows) =>
          s.save([...rows.map((r) => ({ ...r, label: "", minGroupSize: "", maxGroupSize: "" })), ...bands.map(asRow)])
        }
      />
      {perPerson && (
        <>
          <div className="mt-4">
            <h3 className="font-semibold text-admin-900">Group price bands (optional)</h3>
            <p className={hintText}>
              A price per person for a group size, for example 1 to 5 travellers at $80 and 6 to 10 at $70. Adults and
              children count towards the group; infants do not. Every adult pays the band price, children and infants
              keep their own prices. A group that fits no band pays the normal prices above. Leave empty to use only
              the normal prices.
            </p>
          </div>
          <RowsEditor
            key={`bands-${JSON.stringify(p.priceTiers)}`}
            caption="Group price bands in USD"
            columns={bandColumns}
            initial={bands.map((t) => ({
              minGroupSize: t.minGroupSize,
              maxGroupSize: t.maxGroupSize,
              amount: t.amount,
              validFrom: t.validFrom,
              validTo: t.validTo,
            }))}
            blank={{ minGroupSize: "", maxGroupSize: "", amount: "", validFrom: "", validTo: "" }}
            addLabel="Add a group band"
            saveLabel="Save group bands"
            emptyText="No group bands. Normal prices apply to every group size."
            canEdit={canEdit}
            pending={sb.pending}
            state={sb.state}
            onSave={(rows) =>
              sb.save([
                ...base.map(asRow),
                ...rows.map((r) => ({ ...r, minGroupSize: r.minGroupSize || "1", label: "", paxType: "ADULT", priority: 0 })),
              ])
            }
          />
        </>
      )}
    </section>
  );
}

export function ExtrasSection({
  p,
  canEdit,
  locale,
  languageName,
}: Props & { locale: string; languageName: string }) {
  const s = useSection(p.id, "extras", locale);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const initial = p.options.map((o) => ({
    id: o.id,
    name: o.translations[locale]?.name ?? o.translations.en?.name ?? "",
    description: o.translations[locale]?.description ?? "",
    pricingModel: o.pricingModel,
    amount: o.amount,
    maxQuantity: o.maxQuantity,
    required: o.required,
    active: o.active,
  }));
  return (
    <div className="flex flex-col gap-3">
      <p className={hintText}>
        Extras travellers can add while booking, such as lunch or a private guide. Names are saved for{" "}
        {languageName}. Bookings keep the name and price they were made with.
      </p>
      <RowsEditor
        key={JSON.stringify(initial)}
        caption="Extras"
        columns={[
          { name: "name", label: `Name (${languageName})`, max: 120, dir },
          { name: "description", label: "Description", kind: "textarea", max: 500, dir },
          {
            name: "pricingModel",
            label: "Charged",
            kind: "select",
            options: [
              { value: "PER_PERSON", label: "Per person" },
              { value: "PER_GROUP", label: "Per booking" },
            ],
          },
          { name: "amount", label: "Price in US$", kind: "money", width: "w-28" },
          { name: "maxQuantity", label: "Most per booking", kind: "number", width: "w-24" },
          { name: "required", label: "Always added", kind: "checkbox" },
          { name: "active", label: "Offered", kind: "checkbox" },
        ]}
        initial={initial}
        blank={{
          id: "",
          name: "",
          description: "",
          pricingModel: "PER_PERSON",
          amount: "",
          maxQuantity: "",
          required: false,
          active: true,
        }}
        addLabel="Add an extra"
        emptyText="No extras."
        canEdit={canEdit}
        pending={s.pending}
        state={s.state}
        onSave={(rows) => s.save(rows)}
      />
    </div>
  );
}

export function PickupsSection({
  p,
  canEdit,
  destinations,
}: Props & { destinations: { id: string; name: string }[] }) {
  const s = useSection(p.id, "pickups");
  const fallback = p.primaryDestinationId;
  return (
    <div className="flex flex-col gap-3">
      <p className={hintText}>
        Hotels and meeting points travellers can choose. A point used by a booking cannot be removed; rename
        it instead. The time offset moves the pickup before (negative) or after the start time, in minutes.
      </p>
      <RowsEditor
        key={JSON.stringify(p.pickupPoints)}
        caption="Pickup points"
        columns={[
          { name: "name", label: "Name", max: 200 },
          {
            name: "type",
            label: "Kind",
            kind: "select",
            options: [
              { value: "hotel", label: "Hotel" },
              { value: "meeting_point", label: "Meeting point" },
            ],
          },
          {
            name: "destinationId",
            label: "Destination",
            kind: "select",
            options: destinations.map((d) => ({ value: d.id, label: d.name })),
          },
          { name: "pickupTimeOffsetMin", label: "Time offset (min)", kind: "number", width: "w-28" },
          { name: "extraFee", label: "Extra fee US$", kind: "money", width: "w-28" },
        ]}
        initial={p.pickupPoints.map(({ bookings, ...x }) => ({ ...x, used: bookings }))}
        blank={{
          id: "",
          name: "",
          type: "hotel",
          destinationId: fallback,
          pickupTimeOffsetMin: "",
          extraFee: "",
          used: 0,
        }}
        lockRow={(r) => (Number(r.used) > 0 ? "Used by bookings" : null)}
        addLabel="Add a pickup point"
        emptyText="No pickup points. Travellers will meet at the meeting point in the texts."
        canEdit={canEdit}
        pending={s.pending}
        state={s.state}
        onSave={(rows) => s.save(rows.map((r) => ({ ...r, used: undefined })))}
      />
    </div>
  );
}

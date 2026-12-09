import { Bus, CarFront, Plane } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import type { TransferService, TransfersView } from "@/server/modules/public/queries";
import { TransferRequestForm } from "./forms/TransferRequestForm";
import { MediaFrame } from "./Media";
import type { ReelItem } from "./ReelCarousel";

const MODE_ICON = { car: CarFront, bus: Bus, air: Plane } as const;

export function modeLabel(t: Messages, mode: "car" | "bus" | "air") {
  const p = t.lux.transfers;
  return mode === "car" ? p.modeCar : mode === "bus" ? p.modeBus : p.modeAir;
}

/** One transfer (for example Hurghada Airport to Luxor by premium car): photos, how it travels, video. */
export function TransferCard({ s, t }: { s: TransferService; t: Messages }) {
  const Icon = s.mode ? MODE_ICON[s.mode] : null;
  return (
    <li className="flex flex-col overflow-hidden rounded-[22px] border border-grey-200 bg-white shadow-[0_18px_40px_-34px_rgba(7,28,46,0.6)]">
      {s.photos[0] && <MediaFrame image={s.photos[0]} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="aspect-[16/10]" />}
      {s.photos.length > 1 && (
        <div className="grid grid-cols-3 gap-1 pt-1">
          {s.photos.slice(1, 4).map((ph, i) => (
            <MediaFrame key={i} image={ph} sizes="20vw" className="aspect-[4/3]" />
          ))}
        </div>
      )}
      <div className="flex flex-1 flex-col p-6">
        {s.mode && Icon && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-navy-950 px-3 py-1 text-xs font-medium text-gold-400">
            <Icon aria-hidden className="size-3.5" />
            {modeLabel(t, s.mode)}
          </span>
        )}
        <h3 className="mt-3 font-display text-2xl text-navy-900">{s.name}</h3>
        {s.description && <p className="mt-2 leading-relaxed text-grey-700">{s.description}</p>}
      </div>
    </li>
  );
}

/** The request form, prefilled with a transfer type on that type's page. */
export function TransferRequest({
  t,
  locale,
  data,
  places,
  defaultType,
  sourcePage,
}: {
  t: Messages;
  locale: Locale;
  data: TransfersView;
  places: string[];
  defaultType?: string;
  sourcePage: string;
}) {
  const p = t.lux.transfers;
  return (
    <section id="request" aria-labelledby="request-title" className="scroll-mt-24 bg-navy-950 py-14 lg:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
        <div className="text-white">
          <span aria-hidden className="block h-px w-14 bg-gold-500" />
          <h2 id="request-title" className="mt-5 font-display text-[clamp(1.9rem,3.2vw,2.7rem)] leading-tight">{p.reqTitle}</h2>
          <p className="mt-3 leading-relaxed text-white/75">{p.reqIntro}</p>
        </div>
        <div className="rounded-[24px] border border-gold-500/50 bg-white p-5 shadow-2xl sm:p-8">
          <TransferRequestForm
            locale={locale}
            sourcePage={sourcePage}
            defaultType={defaultType}
            types={data.types.map((x) => x.name)}
            vehicles={data.vehicles.map((v) => v.name)}
            places={places}
            labels={{
              name: t.contact.name,
              email: t.contact.emailField,
              phone: t.contact.phoneField,
              preferredContact: t.contact.preferredContact,
              byEmail: t.contact.byEmail,
              byPhone: t.contact.byPhone,
              byWhatsapp: t.contact.byWhatsapp,
              reqType: p.reqType,
              anyType: p.anyType,
              reqMode: p.reqMode,
              anyMode: p.anyMode,
              modeCar: p.modeCar,
              modeBus: p.modeBus,
              modeAir: p.modeAir,
              reqVehicle: p.reqVehicle,
              anyVehicle: p.anyVehicle,
              pickup: p.pickup,
              pickupHint: p.pickupHint,
              dropoff: p.dropoff,
              arrivalDate: p.arrivalDate,
              arrivalTime: p.arrivalTime,
              departureDate: p.departureDate,
              flight: p.flight,
              adults: p.adults,
              children: p.children,
              suitcases: p.suitcases,
              notes: p.notes,
              consent: t.forms.consent,
              send: p.send,
              sending: t.forms.sending,
              sentTitle: p.sentTitle,
              sentBody: p.sentBody,
              optional: t.common.optional,
              honeypot: t.forms.honeypot,
            }}
          />
        </div>
      </div>
    </section>
  );
}

/** Video URLs as carousel items (vertical cards that open in a sound-on popup). */
export function videoReels(urls: string[], prefix: string): ReelItem[] {
  return urls.map((video, i) => ({ id: `${prefix}-${i}`, title: "", poster: null, video, embed: null, socialUrl: null }));
}

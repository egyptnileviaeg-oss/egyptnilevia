import { Anchor, CalendarDays, Hotel, MapPin, Route, Ship, Users } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { money } from "./format";
import type { Messages } from "@/i18n/messages/en";
import type { CruiseCategory, CruiseDetails } from "@/server/modules/public/queries";
import { CruiseRequestForm } from "./forms/CruiseRequestForm";

const CATS: CruiseCategory[] = ["standard", "deluxe", "ultraDeluxe", "luxury"];

/** Nile cruise page extras: key facts, prices by cabin and season, ships and children's prices. */
export function CruiseDetailsBlock({ d, t, locale, part }: { d: CruiseDetails; t: Messages; locale: Locale; part: "facts" | "prices" }) {
  const c = t.lux.cruise;
  const facts = [
    [CalendarDays, c.schedule, d.schedule],
    [Route, c.route, d.route],
    [MapPin, c.pickup, d.pickup],
    [Users, c.tourType, d.tourType ? c[d.tourType] : ""],
  ].filter(([, , v]) => v) as [typeof Ship, string, string][];
  const cats = CATS.filter((k) => d.prices[k]);
  const h2 = "font-display text-[2rem] leading-tight text-navy-900";
  return (
    <>
      {part === "facts" && facts.length > 0 && (
        <section aria-labelledby="cruise-facts" className="overflow-hidden rounded-2xl bg-navy-950 text-white">
          <h2 id="cruise-facts" className="sr-only">{c.title}</h2>
          <dl className="grid divide-white/10 sm:grid-cols-2 sm:divide-x lg:grid-cols-4 rtl:sm:divide-x-reverse">
            {facts.map(([Icon, label, value]) => (
              <div key={label} className="flex gap-3 border-b border-white/10 p-5 last:border-0 sm:border-b-0">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-gold-500" />
                <div>
                  <dt className="text-xs font-semibold tracking-[0.14em] text-white/60 uppercase">{label}</dt>
                  <dd className="mt-1 leading-snug">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>
      )}
      {part === "prices" && cats.length > 0 && (
        <section id="prices" aria-labelledby="prices-h" className="scroll-mt-40 rounded-2xl border border-grey-200 bg-white p-6 sm:p-8">
          <h2 id="prices-h" className={h2}>{c.pricesTitle}</h2>
          <p className="mt-2 text-grey-700">{c.pricesIntro}</p>
          {cats.map((k) => {
            const p = d.prices[k]!;
            return (
              <div key={k} className="mt-6 overflow-x-auto rounded-xl border border-gold-500/40">
                <table className="w-full min-w-[30rem] text-start text-sm">
                  <caption className="bg-navy-950 px-4 py-3 text-start font-semibold text-white">
                    <Ship aria-hidden className="me-2 inline size-4 text-gold-500" />
                    {c[k]}
                  </caption>
                  <thead className="bg-grey-50 text-grey-700">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">{c.cabin}</th>
                      <th scope="col" className="px-4 py-3 text-end font-semibold">{c.summer}</th>
                      <th scope="col" className="px-4 py-3 text-end font-semibold">{c.winter}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[c.triple, c.double, c.single].map((room, i) => (
                      <tr key={room} className="border-t border-grey-200">
                        <th scope="row" className="px-4 py-3 text-start font-medium text-navy-900">{room}</th>
                        {[p.summer[i], p.winter[i]].map((v, j) => (
                          <td key={j} className="px-4 py-3 text-end font-display text-lg text-navy-900 tabular-nums">
                            {v ? <bdi>{money(String(v), "USD", locale)}</bdi> : "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          <div className="mt-8 rounded-xl bg-grey-50 p-5">
            <h3 className="font-semibold text-navy-900">{c.childrenTitle}</h3>
            <ul className="mt-3 grid gap-2 text-sm text-grey-700 sm:grid-cols-2">
              {[c.child0, c.child2, c.child6, c.child12].map((x) => (
                <li key={x} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-500" />
                  {x}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-grey-600">{c.childNote}</p>
          </div>
        </section>
      )}
      {part === "prices" && (d.ships.length > 0 || d.hotel) && (
        <section aria-labelledby="stay-h" className="rounded-2xl border border-grey-200 bg-white p-6 sm:p-8">
          <h2 id="stay-h" className={h2}>{c.stayTitle}</h2>
          {d.ships.length > 0 && (
            <>
              <p className="mt-2 text-grey-700">{c.shipsIntro}</p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {d.ships.map((s) => (
                  <li key={s} className="flex items-center gap-3 rounded-xl border border-grey-200 px-4 py-3">
                    <Anchor aria-hidden className="size-5 shrink-0 text-teal-600" />
                    <span>
                      <span className="block font-semibold text-navy-900" dir="ltr">{s}</span>
                      <span className="block text-xs text-grey-600">{c.shipFeatures}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {d.hotel && (
            <p className="mt-5 flex items-start gap-3 rounded-xl bg-grey-50 p-4 text-grey-700">
              <Hotel aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-600" />
              <span>
                <span className="block font-semibold text-navy-900">{c.hotel}</span>
                {d.hotel}
              </span>
            </p>
          )}
        </section>
      )}
    </>
  );
}

/** Booking box for cruises: price "from" and a jump to the request form (no checkout). */
export function CruisePriceBox({ d, t }: { d: CruiseDetails; t: Messages }) {
  const c = t.lux.cruise;
  return (
    <>
      <p className="text-sm text-grey-700">{c.boxIntro}</p>
      <a href="#cruise-request" className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-navy-900 px-6 font-semibold text-white hover:bg-navy-950">
        {c.reqButton}
      </a>
      {d.fromPrice != null && (
        <a href="#prices" className="mt-4 block text-center text-sm text-navy-900 underline underline-offset-2">
          {c.seePrices}
        </a>
      )}
    </>
  );
}

export function CruiseRequest({ t, locale, d, cruise, code, sourcePage }: { t: Messages; locale: Locale; d: CruiseDetails; cruise: string; code: string; sourcePage: string }) {
  const c = t.lux.cruise;
  const cats = (Object.keys(d.prices).length ? CATS.filter((k) => d.prices[k]) : CATS).map((k) => ({ value: k, label: c[k] }));
  return (
    <section id="cruise-request" aria-labelledby="cruise-request-h" className="scroll-mt-24 bg-navy-950 py-14 lg:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
        <div className="text-white">
          <span aria-hidden className="block h-px w-14 bg-gold-500" />
          <h2 id="cruise-request-h" className="mt-5 font-display text-[clamp(1.9rem,3.2vw,2.7rem)] leading-tight">{c.reqTitle}</h2>
          <p className="mt-3 leading-relaxed text-white/75">{c.reqIntro}</p>
          <ul className="mt-6 space-y-2 text-sm text-white/80">
            {[c.promise1, c.promise2, c.promise3].map((x) => (
              <li key={x} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-500" />
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[24px] border border-gold-500/50 bg-white p-5 shadow-2xl sm:p-8">
          <CruiseRequestForm
            locale={locale}
            cruise={cruise}
            code={code}
            sourcePage={sourcePage}
            categories={cats}
            cabins={[
              { value: "double", label: c.double },
              { value: "triple", label: c.triple },
              { value: "single", label: c.single },
            ]}
            labels={{
              name: t.contact.name,
              email: t.contact.emailField,
              phone: t.contact.phoneField,
              preferredContact: t.contact.preferredContact,
              byEmail: t.contact.byEmail,
              byPhone: t.contact.byPhone,
              byWhatsapp: t.contact.byWhatsapp,
              category: c.category,
              anyCategory: c.anyCategory,
              cabin: c.cabin,
              anyCabin: c.anyCabin,
              startDate: c.startDate,
              flexible: c.flexible,
              adults: t.lux.transfers.adults,
              children: t.lux.transfers.children,
              childAges: c.childAges,
              childAgesHint: c.childAgesHint,
              nationality: c.nationality,
              notes: t.lux.transfers.notes,
              consent: t.forms.consent,
              send: c.reqButton,
              sending: t.forms.sending,
              sentTitle: t.lux.transfers.sentTitle,
              sentBody: c.sentBody,
              optional: t.common.optional,
              honeypot: t.forms.honeypot,
            }}
          />
        </div>
      </div>
    </section>
  );
}

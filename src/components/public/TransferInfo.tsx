import { Clock, Crown, HandCoins, Headset, MapPin, Luggage, UserRoundCheck, DoorOpen } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";
import type { TransferDetails } from "@/server/modules/public/queries";

const CLASSES = ["sedan", "family", "minivan", "minibus", "coach"] as const;

function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${m}` : ""}` : `${m} min`;
}

/** Luxury details for one premium transfer type: at-a-glance strip, lead, price table, reasons, steps and extras. No checkout: the request form follows. */
export function TransferInfo({ d, t, locale }: { d: TransferDetails; t: Messages; locale: Locale }) {
  const p = t.lux.transferInfo;
  const usd = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
  const cols = CLASSES.filter((_, i) => d.routes.some((r) => r.prices[i] != null));
  const h2 = "font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight text-navy-900";
  const why = [
    [UserRoundCheck, p.why1t, p.why1],
    [DoorOpen, p.why2t, p.why2],
    [HandCoins, p.why3t, p.why3],
    [Headset, p.why4t, p.why4],
  ] as const;
  const steps = [
    [p.step1t, p.step1],
    [p.step2t, p.step2],
    [p.step3t, p.step3],
    [p.step4t, p.step4],
  ];
  return (
    <>
      <section aria-labelledby="glance" className="bg-navy-950 text-white">
        <div className="container-page py-10 lg:py-12">
          <h2 id="glance" className="flex items-center gap-3 text-xs font-semibold tracking-[0.25em] text-gold-400 uppercase">
            <Crown aria-hidden className="size-4" />
            {p.glance}
          </h2>
          <dl className="mt-6 grid gap-6 sm:grid-cols-3">
            <div className="border-s border-gold-500/50 ps-5">
              <dt className="text-sm text-white/75">{p.fromLabel}</dt>
              <dd className="mt-1 font-display text-3xl">{d.fromPrice != null ? usd(d.fromPrice) : p.onRequest}</dd>
              {d.fromPrice != null && <dd className="text-sm text-white/75">{p.perCar}</dd>}
            </div>
            <div className="border-s border-gold-500/50 ps-5">
              <dt className="text-sm text-white/75">{p.driveTime}</dt>
              <dd className="mt-1 flex items-center gap-2 font-display text-3xl">
                <Clock aria-hidden className="size-5 text-gold-400" />
                {d.minutes != null ? duration(d.minutes) : p.onRequest}
              </dd>
            </div>
            <div className="border-s border-gold-500/50 ps-5">
              <dt className="text-sm text-white/75">{p.meeting}</dt>
              <dd className="mt-1 flex gap-2 text-base leading-relaxed">
                <MapPin aria-hidden className="mt-1 size-5 shrink-0 text-gold-400" />
                {p.meetingText}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {d.lead && (
        <section className="container-page pt-12 lg:pt-16">
          <p className="max-w-3xl border-s-2 border-gold-500 ps-6 font-display text-xl leading-relaxed text-navy-900 lg:text-2xl">{d.lead}</p>
        </section>
      )}

      {d.routes.length > 0 && (
        <section aria-labelledby="prices" className="container-page pt-12 lg:pt-16">
          <h2 id="prices" className={h2}>
            {p.pricesTitle}
          </h2>
          <p className="mt-3 max-w-2xl text-grey-700">{p.pricesIntro}</p>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-gold-500/40 shadow-[0_20px_50px_-30px_rgba(13,44,69,0.45)]">
            <table className="w-full min-w-[640px] text-start text-sm">
              <thead className="bg-navy-900 text-white">
                <tr>
                  <th scope="col" className="px-5 py-4 text-start font-semibold">
                    {p.route}
                  </th>
                  {cols.map((c) => (
                    <th key={c} scope="col" className="px-4 py-4 text-end font-semibold">
                      {p[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.routes.map((r) => (
                  <tr key={r.to} className="border-t border-ivory-100 odd:bg-white even:bg-ivory-50">
                    <th scope="row" className="px-5 py-4 text-start font-semibold text-navy-900">
                      {r.to}
                      <span className="block text-xs font-normal text-grey-700">
                        {r.km} km · {duration(r.minutes)}
                      </span>
                    </th>
                    {cols.map((c) => {
                      const v = r.prices[CLASSES.indexOf(c)];
                      return (
                        <td key={c} className="px-4 py-4 text-end">
                          {v != null ? <span className="font-display text-lg text-navy-900">{usd(v)}</span> : <span className="text-grey-700">{p.onRequest}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="why" className="container-page pt-12 lg:pt-16">
        <h2 id="why" className={h2}>
          {p.whyTitle}
        </h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {why.map(([Icon, title, text]) => (
            <li key={title} className="rounded-2xl border border-ivory-100 bg-white p-6 shadow-sm">
              <span className="grid size-11 place-items-center rounded-full bg-navy-950 text-gold-400">
                <Icon aria-hidden className="size-5" />
              </span>
              <h3 className="mt-4 font-display text-xl text-navy-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-grey-700">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how" className="container-page pt-12 lg:pt-16">
        <h2 id="how" className={h2}>
          {p.howTitle}
        </h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="relative border-t-2 border-gold-500 pt-5">
              <span aria-hidden className="font-display text-4xl text-gold-700">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 font-semibold text-navy-900">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-grey-700">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="extras" className="container-page pt-12 lg:pt-16">
        <h2 id="extras" className={h2}>
          {p.extrasTitle}
        </h2>
        <ul className="mt-6 flex flex-wrap gap-3">
          {[p.extra1, p.extra2, p.extra3, p.extra4].map((x) => (
            <li key={x} className="flex items-center gap-2 rounded-full border border-gold-500/50 bg-ivory-50 px-4 py-2 text-sm text-navy-900">
              <Luggage aria-hidden className="size-4 text-gold-700" />
              {x}
            </li>
          ))}
        </ul>
        <a href="#request" className="mt-8 inline-flex rounded-full bg-navy-900 px-7 py-3 text-sm font-semibold tracking-wide text-white transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500">
          {p.cta}
        </a>
      </section>
    </>
  );
}

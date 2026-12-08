import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PageHeader } from "@/components/public/PageHeader";
import { ContactForm } from "@/components/public/forms/ContactForm";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { SocialIcon } from "@/components/site/SiteFooter";
import { getCompany, getPageHero, getProductCards } from "@/server/modules/public";

/** Reads the page's banner photo before rendering, like the other content pages. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.contact.title, description: t.contact.intro, alternates: sameInAll(locale, "/contact") };
}

export default async function ContactPage({ searchParams }: PageProps<"/[locale]/contact">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("contact")}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.contact.title }]}
        title={t.contact.title}
        intro={t.contact.intro}
      />
      <div className="bg-grey-50">
        <div className="container-page grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-12 lg:py-20">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <Details locale={locale} t={t} />
          </Suspense>
          <section aria-labelledby="form-title" className="rounded-2xl bg-white p-6 shadow-card sm:p-10">
            <h2 id="form-title" className="font-display text-3xl text-navy-900">
              {t.contact.formTitle}
            </h2>
            <div className="mt-6">
              <Suspense fallback={<Skeleton className="h-96 w-full" />}>
                {searchParams.then((sp) => (
                  <Form locale={locale} t={t} code={typeof sp.product === "string" ? sp.product.slice(0, 32) : undefined} />
                ))}
              </Suspense>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

async function Form({ locale, t, code }: { locale: Locale; t: Messages; code?: string }) {
  const product = code ? (await getProductCards(locale)).find((p) => p.code === code) : undefined;
  return (
    <ContactForm
      locale={locale}
      productCode={product?.code}
      productTitle={product ? interpolate(t.contact.aboutProduct, { title: product.title }) : undefined}
      labels={{
        name: t.contact.name,
        email: t.contact.emailField,
        phone: t.contact.phoneField,
        preferredContact: t.contact.preferredContact,
        byEmail: t.contact.byEmail,
        byPhone: t.contact.byPhone,
        byWhatsapp: t.contact.byWhatsapp,
        subject: t.contact.subject,
        message: t.contact.message,
        consent: t.forms.consent,
        send: t.contact.send,
        sending: t.forms.sending,
        sentTitle: t.contact.sentTitle,
        sentBody: t.contact.sentBody,
        optional: t.common.optional,
        honeypot: t.forms.honeypot,
      }}
    />
  );
}

const tel = (n: string) => n.split(/\s[–-]\s/)[0]!.replace(/[^+\d]/g, "");

/** Every way to reach the team, from the company settings. Only configured details are shown. */
async function Details({ locale, t }: { locale: Locale; t: Messages }) {
  const c = await getCompany(locale);
  const phones = [c.phone, ...c.extraPhones].filter((x): x is string => !!x);
  const emails = [c.email, ...c.extraEmails].filter((x): x is string => !!x);
  const card = (icon: ReactNode, title: string, body: ReactNode) => (
    <div className="flex gap-4 rounded-2xl bg-white p-5 shadow-card">
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-600/10 text-teal-700">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold tracking-[0.04em] text-grey-600">{title}</h3>
        <div className="mt-1 space-y-1 text-navy-900 [&_a]:break-words [&_a]:underline-offset-2 [&_a:hover]:underline">{body}</div>
      </div>
    </div>
  );
  return (
    <aside aria-labelledby="details-title" className="flex flex-col gap-4 self-start">
      <h2 id="details-title" className="font-display text-3xl text-navy-900">
        {t.contact.detailsTitle}
      </h2>
      {c.whatsapp && (
        <a
          href={`https://wa.me/${c.whatsapp.replace(/[^\d]/g, "")}`}
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-full bg-[#1f9d55] px-6 py-3.5 font-medium text-white transition-colors hover:bg-[#188046]"
        >
          <MessageCircle aria-hidden className="size-5" />
          {t.contact.chatWhatsapp}
          <span dir="ltr" className="text-white/85">
            {c.whatsapp}
          </span>
        </a>
      )}
      {phones.length > 0 &&
        card(
          <Phone className="size-5" />,
          t.contact.callUs,
          phones.map((n) => (
            <p key={n}>
              <a href={`tel:${tel(n)}`} dir="ltr">
                {n}
              </a>
            </p>
          )),
        )}
      {emails.length > 0 &&
        card(
          <Mail className="size-5" />,
          t.contact.emailUs,
          emails.map((e) => (
            <p key={e}>
              <a href={`mailto:${e}`}>{e}</a>
            </p>
          )),
        )}
      {c.address &&
        card(
          <MapPin className="size-5" />,
          t.contact.visitUs,
          <>
            <p className="whitespace-pre-line">{c.address}</p>
            {c.licence && (
              <p className="text-sm text-grey-600">
                {t.contact.licence}: {c.licence}
              </p>
            )}
          </>,
        )}
      {c.social.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-card">
          <h3 className="text-sm font-semibold tracking-[0.04em] text-grey-600">{t.contact.followUs}</h3>
          <ul className="mt-3 flex flex-wrap gap-3">
            {c.social.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  rel="noopener noreferrer"
                  aria-label={s.platform}
                  title={s.platform}
                  className="flex size-11 items-center justify-center rounded-full border border-grey-200 text-navy-900 transition-colors hover:border-gold-500 hover:text-gold-700"
                >
                  <SocialIcon platform={s.platform} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

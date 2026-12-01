import type { Metadata } from "next";
import { Suspense, type ReactElement } from "react";
import { PageHeader } from "@/components/public/PageHeader";
import { ContactForm } from "@/components/public/forms/ContactForm";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { getCompany, getProductCards } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.contact.title, description: t.contact.intro, alternates: sameInAll(locale, "/contact") };
}

export default async function ContactPage({ searchParams }: PageProps<"/[locale]/contact">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.contact.title }]}
        title={t.contact.title}
        intro={t.contact.intro}
      />
      <div className="container-page grid gap-12 py-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:py-16">
        <section aria-labelledby="form-title">
          <h2 id="form-title" className="font-display text-3xl text-navy-900">
            {t.contact.formTitle}
          </h2>
          <div className="mt-6">
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              {searchParams.then((sp) => (
                <Form
                  locale={locale}
                  t={t}
                  code={typeof sp.product === "string" ? sp.product.slice(0, 32) : undefined}
                />
              ))}
            </Suspense>
          </div>
        </section>
        <Suspense fallback={null}>
          <Details locale={locale} t={t} />
        </Suspense>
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

/** Only configured details are shown; nothing is invented while the company profile is incomplete. */
async function Details({ locale, t }: { locale: Locale; t: Messages }) {
  const c = await getCompany(locale);
  type Row = { label: string; value: ReactElement | string };
  const candidates: (Row | null)[] = [
    c.phone
      ? {
          label: t.contact.phone,
          value: (
            <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} dir="ltr">
              {c.phone}
            </a>
          ),
        }
      : null,
    c.whatsapp
      ? {
          label: t.contact.whatsapp,
          value: (
            <a href={`https://wa.me/${c.whatsapp.replace(/[^\d]/g, "")}`} rel="noopener noreferrer" dir="ltr">
              {c.whatsapp}
            </a>
          ),
        }
      : null,
    c.email ? { label: t.contact.email, value: <a href={`mailto:${c.email}`}>{c.email}</a> } : null,
    c.address
      ? { label: t.contact.address, value: <span className="whitespace-pre-line">{c.address}</span> }
      : null,
    c.licence ? { label: t.contact.licence, value: c.licence } : null,
  ];
  const rows = candidates.filter((r): r is Row => r !== null);
  if (rows.length === 0) return null;
  return (
    <aside aria-labelledby="details-title" className="self-start border-s-2 border-gold-500 ps-6">
      <h2 id="details-title" className="font-display text-3xl text-navy-900">
        {t.contact.detailsTitle}
      </h2>
      <dl className="mt-6 space-y-4">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="text-sm text-grey-500">{r.label}</dt>
            <dd className="mt-0.5 text-navy-900 [&_a]:underline-offset-2 [&_a:hover]:underline">{r.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

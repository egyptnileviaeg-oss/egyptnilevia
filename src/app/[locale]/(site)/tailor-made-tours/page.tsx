import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/public/PageHeader";
import { TailorMadeForm } from "@/components/public/forms/TailorMadeForm";
import { intlLocale } from "@/components/public/format";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { countryOptions } from "@/lib/countries";
import { sameInAll } from "@/lib/seo";
import { getCategories, getDestinations, getPageHero } from "@/server/modules/public";
import { BUDGETS, COMFORT_LEVELS, PACES, TRAVELLER_STYLES } from "@/server/modules/public/constants";

/** Reads the page's banner photo before rendering, like the other content pages. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: t.tailorMade.title,
    description: t.tailorMade.intro,
    alternates: sameInAll(locale, "/tailor-made-tours"),
  };
}

export default async function TailorMadePage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("tailorMade")}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.tailorMade.title }]}
        title={t.tailorMade.title}
        intro={t.tailorMade.intro}
      />
      <section className="container-page max-w-4xl py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
          <Form locale={locale} t={t} />
        </Suspense>
      </section>
    </>
  );
}

async function Form({ locale, t }: { locale: Locale; t: Messages }) {
  const [destinations, categories] = await Promise.all([getDestinations(locale), getCategories(locale)]);
  const tm = t.tailorMade;
  return (
    <TailorMadeForm
      locale={locale}
      destinations={destinations.map((d) => ({ value: d.key, label: d.name }))}
      interests={categories.map((c) => ({ value: c.key, label: c.name }))}
      countries={countryOptions(intlLocale(locale))}
      labels={{
        stepsLabel: tm.stepsLabel,
        stepCount: tm.stepCount,
        steps: [tm.steps.personal, tm.steps.trip, tm.steps.travellers, tm.steps.preferences, tm.steps.budget],
        name: t.contact.name,
        email: t.contact.emailField,
        phone: t.contact.phoneField,
        country: tm.country,
        chooseCountry: tm.chooseCountry,
        preferredContact: t.contact.preferredContact,
        contactOptions: [
          { value: "email", label: t.contact.byEmail },
          { value: "phone", label: t.contact.byPhone },
          { value: "whatsapp", label: t.contact.byWhatsapp },
        ],
        destinationsLabel: tm.destinationsLabel,
        arrivalDate: tm.arrivalDate,
        flexibleDates: tm.flexibleDates,
        nights: tm.nights,
        adults: tm.adults,
        children: tm.children,
        infants: tm.infants,
        travellerStyle: tm.travellerStyle,
        styles: TRAVELLER_STYLES.map((v) => ({ value: v, label: tm.styles[v] })),
        interests: tm.interests,
        comfort: tm.comfort,
        comforts: COMFORT_LEVELS.map((v) => ({ value: v, label: tm.comforts[v] })),
        pace: tm.pace,
        paces: PACES.map((v) => ({ value: v, label: tm.paces[v] })),
        budget: tm.budget,
        budgets: BUDGETS.map((v) => ({ value: v, label: tm.budgets[v] })),
        occasion: tm.occasion,
        occasionHint: tm.occasionHint,
        accessibility: tm.accessibility,
        notes: tm.notes,
        consent: t.forms.consent,
        back: tm.back,
        next: tm.next,
        submit: tm.submit,
        sending: t.forms.sending,
        sentTitle: tm.sentTitle,
        sentBody: tm.sentBody,
        optional: t.common.optional,
        fixErrors: t.forms.fixErrors,
        honeypot: t.forms.honeypot,
      }}
    />
  );
}

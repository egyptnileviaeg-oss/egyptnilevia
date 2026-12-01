import type { Metadata } from "next";
import { localeInfo, locales } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { staffBookingOptions } from "@/server/modules/booking";
import { cairoDate } from "@/server/modules/booking/time";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader, str } from "../../ui";
import { StaffBookingForm } from "./StaffBookingForm";

export const metadata: Metadata = { title: "New booking" };

export default async function NewBookingPage({ searchParams }: PageProps<"/dashboard/bookings/new">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "booking:create")) return <NoAccess />;
  const { products, enquiry } = await staffBookingOptions(actor, str((await searchParams).enquiry));
  const order = (l: string) => (locales as readonly string[]).indexOf(l);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="New booking"
        description="For bookings taken by phone, email or in person. The booking follows the same rules, places and prices as the website, and is assigned to you."
      />
      {products.length === 0 ? (
        <p className="text-grey-500">No published tours or excursions yet. Publish one first.</p>
      ) : (
        <StaffBookingForm
          enquiry={
            enquiry
              ? {
                  id: enquiry.id,
                  name: enquiry.name,
                  email: enquiry.email,
                  phone: enquiry.phone ?? "",
                  country: enquiry.country ?? "",
                  locale: enquiry.locale,
                  productId: enquiry.productId ?? "",
                  label: enquiry.subject ?? enquiry.name,
                }
              : null
          }
          today={cairoDate(new Date())}
          languageNames={Object.fromEntries(locales.map((l) => [l, localeInfo[l].englishName]))}
          products={products.map((p) => {
            const langs = p.translations.map((t) => t.locale).sort((a, b) => order(a) - order(b));
            return {
              id: p.id,
              code: p.code,
              bookingMode: p.bookingMode,
              title: (p.translations.find((t) => t.locale === "en") ?? p.translations[0]).title,
              languages: langs,
              pickups: p.pickupPoints,
            };
          })}
        />
      )}
    </div>
  );
}
